import {
  LIMITS,
  POST_TAGS,
  TAG_LABELS,
  DEFAULT_ALLOWED_ORIGINS,
  validateText,
  moderateContent,
  beijingDayKey,
  beijingWeekStart,
  addDays,
  curatedUntilDay,
  isPubliclyVisible,
  selectTopPosts,
  inspectImage,
} from './rules.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder('utf-8', { fatal: true });

export class AppError extends Error {
  constructor(code, status = 400, extra = {}) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.extra = extra;
  }
}

function fail(code, status = 400, extra = {}) {
  throw new AppError(code, status, extra);
}

function allowedOrigins(env) {
  const configured = typeof env?.ALLOWED_ORIGINS === 'string'
    ? env.ALLOWED_ORIGINS.split(',').map((item) => item.trim()).filter(Boolean)
    : [];
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured]);
}

function publicLimits() {
  return {
    titleMin: LIMITS.titleMin,
    titleMax: LIMITS.titleMax,
    bodyMin: LIMITS.bodyMin,
    bodyMax: LIMITS.bodyMax,
    replyMin: LIMITS.replyMin,
    replyMax: LIMITS.replyMax,
    imagesPerPost: LIMITS.imagesPerPost,
    imageBytes: LIMITS.imageBytes,
    imageMinSide: LIMITS.imageMinSide,
    imageMaxSide: LIMITS.imageMaxSide,
    reportHideThreshold: LIMITS.reportHideThreshold,
    topPostsPerDay: LIMITS.topPostsPerDay,
    curatedKeepDays: LIMITS.curatedKeepDays,
    maxCurated: LIMITS.maxCurated,
    postsPerDeviceDay: LIMITS.postsPerDeviceDay,
  };
}

function leaderboardLimits() {
  return {
    top: LIMITS.leaderboardTop,
    nicknameMin: LIMITS.leaderboardNicknameMin,
    nicknameMax: LIMITS.leaderboardNicknameMax,
    dailyCap: LIMITS.leaderboardDailyCap,
    weeklyCap: LIMITS.leaderboardWeeklyCap,
    reportsPerDeviceDay: LIMITS.leaderboardReportsPerDeviceDay,
    maxStreakDays: LIMITS.leaderboardMaxStreakDays,
  };
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function clientIp(request) {
  const direct = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip');
  if (direct && direct.trim()) return direct.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) return forwarded.split(',')[0].trim();
  return 'unknown';
}

function normalizePath(pathname) {
  const stripped = pathname
    .replace(/^\/(?:functions\/v1\/)?comments-api(?=\/|$)/, '')
    .replace(/\/+$/, '');
  return stripped || '/';
}


function validateLeaderboardNickname(raw) {
  const result = validateText(raw, {
    min: LIMITS.leaderboardNicknameMin,
    max: LIMITS.leaderboardNicknameMax,
    multiline: false,
  });
  if (!result.ok || !/[A-Za-z0-9\u3400-\u9fff]/u.test(result.text)) fail('invalid_input', 400);
  const moderation = moderateContent({ body: result.text });
  if (!moderation.allowed) {
    fail('moderation_blocked', 422, {
      categories: moderation.categories.map(({ id, label }) => ({ id, label })),
      suggestion: moderation.suggestion,
    });
  }
  return result.text;
}

function mapLeaderboardEntry(row, rank, isMe) {
  return {
    rank,
    nickname: row.nickname,
    score: row.score,
    days: row.days,
    streakDays: row.streak_days,
    updatedAt: row.updated_at,
    isMe,
  };
}

export function createApp({ db, storage, env = {}, now = () => new Date() }) {
  function dbFail(error) {
    const code = typeof error?.code === 'string' ? error.code : 'unknown';
    console.error('comments_db_error', code);
    fail('service_unavailable', 503);
  }

  function unwrap(result) {
    if (result?.error) dbFail(result.error);
    return result?.data ?? null;
  }

  async function countRows(table, column, filters) {
    let query = db.from(table).select(column, { count: 'exact' });
    for (const [key, value] of Object.entries(filters)) query = query.eq(key, value);
    const result = await query.limit(1);
    if (result?.error) dbFail(result.error);
    if (!Number.isSafeInteger(result?.count) || result.count < 0) fail('service_unavailable', 503);
    return result.count;
  }

  async function consumeIpRateLimit(ipHash, bucket, limit, windowSeconds, nowDate) {
    const result = await db.rpc('consume_comment_rate_limit', {
      p_key: `${ipHash}:${bucket}:${windowSeconds}`,
      p_limit: limit,
      p_window_seconds: windowSeconds,
      p_now: nowDate.toISOString(),
    });
    if (result?.error) dbFail(result.error);
    return result?.data === true;
  }

  async function readBytes(request, maxBytes) {
    const declared = Number(request.headers.get('content-length') || 0);
    if (Number.isFinite(declared) && declared > maxBytes) fail('payload_too_large', 413);
    if (!request.body) return new Uint8Array(0);
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          fail('payload_too_large', 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  }

  async function readJson(request) {
    const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') fail('invalid_input', 400);
    const bytes = await readBytes(request, LIMITS.jsonBodyBytes);
    let parsed;
    try {
      parsed = JSON.parse(TEXT_DECODER.decode(bytes));
    } catch {
      fail('invalid_input', 400);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('invalid_input', 400);
    return parsed;
  }

  function readDeviceId(request) {
    const raw = request.headers.get('x-device-id')?.trim().toLowerCase();
    return raw && LIMITS.deviceIdPattern.test(raw) ? raw : null;
  }

  async function resolveDevice(request, required) {
    const raw = readDeviceId(request);
    if (!raw) {
      if (required) fail('device_required', 400);
      return { hash: null };
    }
    return { hash: await sha256Hex(`device:${raw}`) };
  }

  async function requireAdmin(request) {
    const expected = typeof env.ADMIN_KEY === 'string' ? env.ADMIN_KEY : '';
    if (!expected) fail('admin_not_configured', 503);
    const provided = request.headers.get('x-admin-key') || '';
    const [left, right] = await Promise.all([
      sha256Hex(expected),
      sha256Hex(provided),
    ]);
    let diff = 0;
    for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
    if (diff !== 0) fail('admin_required', 401);
  }

  async function deletePostsCascade(ids) {
    const unique = [...new Set(ids.filter((id) => typeof id === 'string' && UUID_RE.test(id)))];
    if (!unique.length) return 0;
    const images = unwrap(await db.from('comment_images').select('id,object_path').in('post_id', unique).limit(1000)) || [];
    const replies = unwrap(await db.from('comment_replies').select('id').in('post_id', unique).limit(2000)) || [];
    const replyIds = replies.map((row) => row.id).filter(Boolean);
    const postReports = await db.from('comment_reports').delete().eq('target_type', 'post').in('target_id', unique);
    if (postReports?.error) dbFail(postReports.error);
    if (replyIds.length) {
      const replyReports = await db.from('comment_reports').delete().eq('target_type', 'reply').in('target_id', replyIds);
      if (replyReports?.error) dbFail(replyReports.error);
    }
    for (const [table, column] of [
      ['comment_likes', 'post_id'],
      ['comment_replies', 'post_id'],
      ['comment_images', 'post_id'],
    ]) {
      const result = await db.from(table).delete().in(column, unique);
      if (result?.error) dbFail(result.error);
    }
    const removed = await db.from('comment_posts').delete().in('id', unique);
    if (removed?.error) dbFail(removed.error);
    if (images.length) {
      try {
        await storage.remove(images.map((row) => row.object_path));
      } catch {
        console.error('comments_storage_remove_failed');
      }
    }
    return unique.length;
  }

  async function runMaintenance(nowDate) {
    const today = beijingDayKey(nowDate);
    const nowIso = nowDate.toISOString();
    let removedPendingImages = 0;
    let curatedPosts = 0;
    let removedPosts = 0;

    const staleLimits = await db.from('comment_rate_limits').delete().lt('expires_at', nowIso);
    if (staleLimits?.error) dbFail(staleLimits.error);

    const keepFromWeek = addDays(beijingWeekStart(nowDate), -7 * LIMITS.leaderboardKeepWeeks);
    const staleLeaderboard = await db.from('leaderboard_entries').delete().lt('week_start', keepFromWeek);
    if (staleLeaderboard?.error) dbFail(staleLeaderboard.error);

    const cutoffIso = new Date(nowDate.getTime() - LIMITS.pendingImageTtlMs).toISOString();
    const pending = unwrap(await db.from('comment_images').select('id,object_path').eq('status', 'pending').lt('created_at', cutoffIso).limit(200)) || [];
    if (pending.length) {
      let storageOk = true;
      try {
        await storage.remove(pending.map((row) => row.object_path));
      } catch {
        storageOk = false;
        console.error('comments_storage_remove_failed');
      }
      if (storageOk) {
        const result = await db.from('comment_images').delete().in('id', pending.map((row) => row.id));
        if (result?.error) dbFail(result.error);
        removedPendingImages = pending.length;
      }
    }

    const oldRows = unwrap(await db.from('comment_posts').select('id,created_day,created_at,status').lt('created_day', today).limit(5000)) || [];
    const nonCurated = oldRows.filter((row) => row.status !== 'curated');
    const activeByDay = new Map();
    for (const row of nonCurated) {
      if (row.status !== 'active') continue;
      const list = activeByDay.get(row.created_day) || [];
      list.push(row);
      activeByDay.set(row.created_day, list);
    }
    const activeIds = nonCurated.filter((row) => row.status === 'active').map((row) => row.id);
    const scoreById = new Map();
    if (activeIds.length) {
      const likes = unwrap(await db.from('comment_likes').select('post_id').in('post_id', activeIds).limit(10000)) || [];
      const replies = unwrap(await db.from('comment_replies').select('post_id').in('post_id', activeIds).eq('status', 'active').limit(10000)) || [];
      for (const row of likes) scoreById.set(row.post_id, (scoreById.get(row.post_id) || 0) + 1);
      for (const row of replies) scoreById.set(row.post_id, (scoreById.get(row.post_id) || 0) + 1);
    }
    const winnerIds = new Set();
    for (const [day, posts] of activeByDay) {
      const winners = selectTopPosts(posts, scoreById, LIMITS.topPostsPerDay);
      const untilDay = curatedUntilDay(day);
      for (const winner of winners) {
        const result = await db.from('comment_posts')
          .update({ status: 'curated', curated_day: day, curated_until_day: untilDay })
          .eq('id', winner.id)
          .eq('status', 'active');
        if (result?.error) dbFail(result.error);
        winnerIds.add(winner.id);
        curatedPosts += 1;
      }
    }

    const deleteIds = new Set();
    for (const row of nonCurated) {
      if (!winnerIds.has(row.id)) deleteIds.add(row.id);
    }
    const expired = unwrap(await db.from('comment_posts').select('id').eq('status', 'curated').lt('curated_until_day', today).limit(2000)) || [];
    for (const row of expired) deleteIds.add(row.id);
    if (deleteIds.size) removedPosts += await deletePostsCascade([...deleteIds]);

    const curatedRows = unwrap(await db.from('comment_posts').select('id,curated_until_day').eq('status', 'curated').order('curated_day', { ascending: false }).order('created_at', { ascending: false }).limit(100)) || [];
    const liveCurated = curatedRows.filter((row) => typeof row.curated_until_day === 'string' && row.curated_until_day >= today);
    const excess = liveCurated.slice(LIMITS.maxCurated).map((row) => row.id);
    if (excess.length) removedPosts += await deletePostsCascade(excess);

    return { today, curatedPosts, removedPosts, removedPendingImages };
  }

  function mapReply(row, deviceHash, reportedReplies) {
    return {
      id: row.id,
      postId: row.post_id,
      body: row.body,
      createdAt: row.created_at,
      createdDay: row.created_day,
      isMine: Boolean(deviceHash && row.device_hash === deviceHash),
      reportedByMe: reportedReplies.has(row.id),
    };
  }

  function mapPost(row, context) {
    const { deviceHash, likeCount, likedByMe, replyCount, repliesByPost, imagesByPost, reportedPosts, reportedReplies } = context;
    return {
      id: row.id,
      tag: row.tag,
      tagLabel: TAG_LABELS[row.tag] || row.tag,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
      createdDay: row.created_day,
      status: row.status,
      curatedDay: row.curated_day || null,
      curatedUntilDay: row.curated_until_day || null,
      likes: likeCount.get(row.id) || 0,
      repliesCount: replyCount.get(row.id) || 0,
      likedByMe: likedByMe.has(row.id),
      reportedByMe: reportedPosts.has(row.id),
      isMine: Boolean(deviceHash && row.device_hash === deviceHash),
      images: imagesByPost.get(row.id) || [],
      replies: (repliesByPost.get(row.id) || []).map((reply) => mapReply(reply, deviceHash, reportedReplies)),
    };
  }

  async function fetchVisiblePost(id, today) {
    const rows = unwrap(await db.from('comment_posts').select('id,device_hash,created_day,created_at,status,curated_until_day,title,body,tag').eq('id', id).limit(1)) || [];
    if (!rows.length) return null;
    return isPubliclyVisible(rows[0], today) ? rows[0] : null;
  }

  async function buildFeed(deviceHash, today) {
    const fields = 'id,device_hash,created_day,created_at,tag,title,body,status,curated_day,curated_until_day,report_count,moderation';
    const todayRows = unwrap(await db.from('comment_posts').select(fields).eq('status', 'active').eq('created_day', today).order('created_at', { ascending: false }).limit(LIMITS.feedPostsLimit)) || [];
    const curatedAll = unwrap(await db.from('comment_posts').select(fields).eq('status', 'curated').order('curated_day', { ascending: false }).order('created_at', { ascending: false }).limit(50)) || [];
    const curatedRows = curatedAll.filter((row) => typeof row.curated_until_day === 'string' && row.curated_until_day >= today).slice(0, LIMITS.maxCurated);
    const rows = [...todayRows, ...curatedRows];
    const ids = rows.map((row) => row.id);

    let replyRows = [];
    let likeRows = [];
    let imageRows = [];
    let reportRows = [];
    if (ids.length) {
      replyRows = unwrap(await db.from('comment_replies').select('id,post_id,device_hash,body,created_day,created_at,status').in('post_id', ids).eq('status', 'active').order('created_at', { ascending: true }).limit(LIMITS.feedRepliesLimit)) || [];
      likeRows = unwrap(await db.from('comment_likes').select('post_id,device_hash').in('post_id', ids).limit(5000)) || [];
      imageRows = unwrap(await db.from('comment_images').select('id,post_id,width,height').in('post_id', ids).eq('status', 'attached').order('created_at', { ascending: true }).limit(500)) || [];
    }
    if (deviceHash) {
      reportRows = unwrap(await db.from('comment_reports').select('target_type,target_id').eq('device_hash', deviceHash).limit(1000)) || [];
    }

    const likeCount = new Map();
    const likedByMe = new Set();
    for (const row of likeRows) {
      likeCount.set(row.post_id, (likeCount.get(row.post_id) || 0) + 1);
      if (deviceHash && row.device_hash === deviceHash) likedByMe.add(row.post_id);
    }
    const replyCount = new Map();
    const repliesByPost = new Map();
    for (const row of replyRows) {
      replyCount.set(row.post_id, (replyCount.get(row.post_id) || 0) + 1);
      const list = repliesByPost.get(row.post_id) || [];
      list.push(row);
      repliesByPost.set(row.post_id, list);
    }
    const imagesByPost = new Map();
    for (const row of imageRows) {
      const list = imagesByPost.get(row.post_id) || [];
      list.push({ id: row.id, width: row.width, height: row.height });
      imagesByPost.set(row.post_id, list);
    }
    const reportedPosts = new Set();
    const reportedReplies = new Set();
    for (const row of reportRows) {
      if (row.target_type === 'post') reportedPosts.add(row.target_id);
      else if (row.target_type === 'reply') reportedReplies.add(row.target_id);
    }

    const context = { deviceHash, likeCount, likedByMe, replyCount, repliesByPost, imagesByPost, reportedPosts, reportedReplies };
    const todayPosts = todayRows.map((row) => mapPost(row, context));
    const curated = curatedRows.map((row) => mapPost(row, context)).sort((a, b) => {
      const dayDiff = String(b.curatedDay || '').localeCompare(String(a.curatedDay || ''));
      if (dayDiff !== 0) return dayDiff;
      const scoreDiff = (b.likes + b.repliesCount) - (a.likes + a.repliesCount);
      if (scoreDiff !== 0) return scoreDiff;
      return Date.parse(a.createdAt) - Date.parse(b.createdAt);
    });

    let quota = { deviceReady: Boolean(deviceHash), canPostToday: false, postsToday: 0, maxPostsPerDay: LIMITS.postsPerDeviceDay };
    if (deviceHash) {
      const postsToday = await countRows('comment_posts', 'id', { device_hash: deviceHash, created_day: today });
      quota = { deviceReady: true, canPostToday: postsToday < LIMITS.postsPerDeviceDay, postsToday, maxPostsPerDay: LIMITS.postsPerDeviceDay };
    }
    return { ok: true, today, quota, limits: publicLimits(), tags: POST_TAGS, todayPosts, curated };
  }

  function imageResponseHeaders(cors) {
    return {
      ...cors,
      'cache-control': 'private, max-age=60',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex, nofollow',
      'content-security-policy': "default-src 'none'; sandbox",
      'cross-origin-resource-policy': 'cross-origin',
    };
  }

  return async function handle(request) {
    const nowDate = now();
    const nowIso = nowDate.toISOString();
    const today = beijingDayKey(nowDate);
    const requestId = crypto.randomUUID();
    const origin = request.headers.get('origin');
    const allowed = allowedOrigins(env);
    const baseHeaders = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };
    if (!origin || !allowed.has(origin)) {
      return new Response(JSON.stringify({ ok: false, error: 'origin_not_allowed', requestId }), {
        status: 403,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', vary: 'Origin' },
      });
    }
    const cors = {
      'access-control-allow-origin': origin,
      vary: 'Origin',
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
      'access-control-allow-headers': 'Content-Type, apikey, authorization, x-client-info, x-supabase-api-version, x-device-id, x-admin-key',
      'access-control-max-age': '600',
    };

    const json = (data, status = 200, extraHeaders = {}) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...cors, ...baseHeaders, 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
      });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...cors, ...baseHeaders } });
    }

    try {
      const url = new URL(request.url);
      const path = normalizePath(url.pathname);
      const ipHash = await sha256Hex(`ip:${clientIp(request)}`);
      const withinMinute = await consumeIpRateLimit(ipHash, 'all', LIMITS.ipRequestsPerMinute, 60, nowDate);
      const withinHour = await consumeIpRateLimit(ipHash, 'all', LIMITS.ipRequestsPerHour, 3600, nowDate);
      if (!withinMinute || !withinHour) fail('rate_limited', 429);
      if (request.method === 'POST' || request.method === 'DELETE') {
        const writeMinute = await consumeIpRateLimit(ipHash, 'write', LIMITS.ipWritesPerMinute, 60, nowDate);
        const writeHour = await consumeIpRateLimit(ipHash, 'write', LIMITS.ipWritesPerHour, 3600, nowDate);
        if (!writeMinute || !writeHour) fail('rate_limited', 429);
      }

      if (path === '/config' && request.method === 'GET') {
        return json({ ok: true, adminEnabled: Boolean(env.ADMIN_KEY), limits: publicLimits(), tags: POST_TAGS });
      }

      if (path === '/maintenance' && request.method === 'POST') {
        const result = await runMaintenance(nowDate);
        return json({ ok: true, ...result });
      }

      if (path === '/feed' && request.method === 'GET') {
        const device = await resolveDevice(request, false);
        const feed = await buildFeed(device.hash, today);
        return json({ ...feed, serverNow: nowIso });
      }

      if (path === '/leaderboard' && request.method === 'GET') {
        const device = await resolveDevice(request, false);
        const weekStart = beijingWeekStart(nowDate);
        const weekEnd = addDays(weekStart, 6);
        const topRows = unwrap(await db.from('leaderboard_entries')
          .select('week_start,device_hash,nickname,score,days,streak_days,created_at,updated_at')
          .eq('week_start', weekStart)
          .order('score', { ascending: false })
          .order('days', { ascending: false })
          .order('updated_at', { ascending: true })
          .order('created_at', { ascending: true })
          .limit(LIMITS.leaderboardTop)) || [];
        const entries = topRows.map((row, index) => mapLeaderboardEntry(row, index + 1, Boolean(device.hash && row.device_hash === device.hash)));
        let me = null;
        if (device.hash) {
          const ownIndex = entries.findIndex((entry) => entry.isMe);
          if (ownIndex >= 0) {
            me = entries[ownIndex];
          } else {
            const ownRows = unwrap(await db.from('leaderboard_entries')
              .select('week_start,device_hash,nickname,score,days,streak_days,created_at,updated_at')
              .eq('week_start', weekStart)
              .eq('device_hash', device.hash)
              .limit(1)) || [];
            if (ownRows.length) me = mapLeaderboardEntry(ownRows[0], null, true);
          }
        }
        return json({ ok: true, today, weekStart, weekEnd, entries, me, limits: leaderboardLimits(), serverNow: nowIso });
      }

      if (path === '/leaderboard/report' && request.method === 'POST') {
        const device = await resolveDevice(request, true);
        const body = await readJson(request);
        const isInt = (value) => typeof value === 'number' && Number.isInteger(value);
        const score = body.score;
        const days = body.days;
        const streakDays = body.streakDays;
        if (!isInt(score) || !isInt(days) || !isInt(streakDays)) fail('invalid_input', 400);
        if (score < 1 || score > LIMITS.leaderboardWeeklyCap) fail('invalid_input', 400);
        if (days < 1 || days > 7) fail('invalid_input', 400);
        if (score > days * LIMITS.leaderboardDailyCap || days > score) fail('invalid_input', 400);
        if (streakDays < 0 || streakDays > LIMITS.leaderboardMaxStreakDays) fail('invalid_input', 400);
        const nickname = validateLeaderboardNickname(body.nickname);
        await runMaintenance(nowDate);
        const withinLimit = await consumeIpRateLimit(device.hash, `leaderboard:${today}`, LIMITS.leaderboardReportsPerDeviceDay, 86400, nowDate);
        if (!withinLimit) fail('rate_limited', 429);

        const weekStart = beijingWeekStart(nowDate);
        const weekEnd = addDays(weekStart, 6);
        const fields = 'week_start,device_hash,nickname,score,days,streak_days,created_at,updated_at';
        const existingRows = unwrap(await db.from('leaderboard_entries').select(fields).eq('week_start', weekStart).eq('device_hash', device.hash).limit(1)) || [];
        const existing = existingRows[0];
        const buildPayload = (currentScore) => {
          if (currentScore >= score) return { nickname, ip_hash: ipHash, updated_at: nowIso };
          return { nickname, score, days, streak_days: streakDays, ip_hash: ipHash, updated_at: nowIso };
        };
        let row;
        if (existing) {
          const payload = buildPayload(existing.score);
          const updated = await db.from('leaderboard_entries').update(payload).eq('week_start', weekStart).eq('device_hash', device.hash);
          if (updated?.error) dbFail(updated.error);
          row = { ...existing, ...payload };
        } else {
          const insert = {
            week_start: weekStart,
            device_hash: device.hash,
            ip_hash: ipHash,
            nickname,
            score,
            days,
            streak_days: streakDays,
            created_at: nowIso,
            updated_at: nowIso,
          };
          const inserted = await db.from('leaderboard_entries').insert(insert);
          if (inserted?.error) {
            if (inserted.error.code !== '23505') dbFail(inserted.error);
            const retryRows = unwrap(await db.from('leaderboard_entries').select(fields).eq('week_start', weekStart).eq('device_hash', device.hash).limit(1)) || [];
            const retry = retryRows[0];
            if (!retry) dbFail(inserted.error);
            const payload = buildPayload(retry.score);
            const updated = await db.from('leaderboard_entries').update(payload).eq('week_start', weekStart).eq('device_hash', device.hash);
            if (updated?.error) dbFail(updated.error);
            row = { ...retry, ...payload };
          } else {
            row = insert;
          }
        }
        return json({ ok: true, weekStart, weekEnd, entry: mapLeaderboardEntry(row, null, true) });
      }

      if (path === '/leaderboard/me' && request.method === 'DELETE') {
        const device = await resolveDevice(request, true);
        const weekStart = beijingWeekStart(nowDate);
        const deleted = await db.from('leaderboard_entries').delete().eq('week_start', weekStart).eq('device_hash', device.hash);
        if (deleted?.error) dbFail(deleted.error);
        return json({ ok: true, weekStart, removed: true });
      }

      if (path === '/images' && request.method === 'POST') {
        const device = await resolveDevice(request, true);
        const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
        if (!['image/png', 'image/jpeg', 'image/webp', 'application/octet-stream'].includes(contentType)) fail('invalid_upload', 422);
        const bytes = await readBytes(request, LIMITS.imageUploadBytes);
        const inspected = inspectImage(bytes);
        if (!inspected.ok) fail('invalid_upload', 422);
        await runMaintenance(nowDate);
        const deviceCount = await countRows('comment_images', 'id', { device_hash: device.hash, created_day: today });
        if (deviceCount >= LIMITS.imagesPerDeviceDay) fail('rate_limited', 429);
        const ipCount = await countRows('comment_images', 'id', { ip_hash: ipHash, created_day: today });
        if (ipCount >= LIMITS.imagesPerIpDay) fail('rate_limited', 429);
        const id = crypto.randomUUID();
        const objectPath = `comments/${id}.${inspected.ext}`;
        try {
          await storage.upload(objectPath, bytes, inspected.mime);
        } catch {
          console.error('comments_storage_upload_failed');
          fail('service_unavailable', 503);
        }
        const inserted = await db.from('comment_images').insert({
          id,
          device_hash: device.hash,
          ip_hash: ipHash,
          post_id: null,
          object_path: objectPath,
          mime: inspected.mime,
          width: inspected.width,
          height: inspected.height,
          size_bytes: inspected.size,
          status: 'pending',
          created_day: today,
          created_at: nowIso,
        });
        if (inserted?.error) {
          try {
            await storage.remove([objectPath]);
          } catch {
            console.error('comments_storage_remove_failed');
          }
          dbFail(inserted.error);
        }
        return json({ ok: true, image: { id, mime: inspected.mime, width: inspected.width, height: inspected.height, size: inspected.size } }, 201);
      }

      const imageMatch = path.match(/^\/images\/([0-9a-f-]{36})$/);
      if (imageMatch && UUID_RE.test(imageMatch[1])) {
        if (request.method === 'DELETE') {
          const device = await resolveDevice(request, true);
          const rows = unwrap(await db.from('comment_images').select('id,device_hash,object_path,status').eq('id', imageMatch[1]).limit(1)) || [];
          if (!rows.length || rows[0].device_hash !== device.hash) fail('not_found', 404);
          if (rows[0].status !== 'pending') fail('invalid_input', 409);
          try {
            await storage.remove([rows[0].object_path]);
          } catch {
            console.error('comments_storage_remove_failed');
            fail('service_unavailable', 503);
          }
          const result = await db.from('comment_images').delete().eq('id', imageMatch[1]).eq('device_hash', device.hash).eq('status', 'pending');
          if (result?.error) dbFail(result.error);
          return json({ ok: true });
        }
        if (request.method === 'GET') {
          const rows = unwrap(await db.from('comment_images').select('id,post_id,object_path,mime,status').eq('id', imageMatch[1]).limit(1)) || [];
          if (!rows.length || rows[0].status !== 'attached' || !rows[0].post_id) fail('not_found', 404);
          const post = await fetchVisiblePost(rows[0].post_id, today);
          if (!post) fail('not_found', 404);
          let bytes;
          try {
            bytes = await storage.download(rows[0].object_path);
          } catch (error) {
            if (error?.code === 'storage_object_not_found') fail('not_found', 404);
            console.error('comments_storage_download_failed');
            fail('service_unavailable', 503);
          }
          const mime = rows[0].mime;
          const ext = mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : 'webp';
          return new Response(bytes, {
            status: 200,
            headers: {
              ...imageResponseHeaders(cors),
              'content-type': mime,
              'content-length': String(bytes.byteLength),
              'content-disposition': `inline; filename="comment-image.${ext}"`,
            },
          });
        }
        return json({ ok: false, error: 'method_not_allowed', requestId }, 405, { allow: 'GET, DELETE' });
      }

      if (path === '/posts' && request.method === 'POST') {
        const device = await resolveDevice(request, true);
        const body = await readJson(request);
        const tag = POST_TAGS.some((item) => item.value === body.tag) ? body.tag : null;
        if (!tag) fail('invalid_input', 400);
        const title = validateText(body.title, { min: LIMITS.titleMin, max: LIMITS.titleMax, multiline: false });
        const text = validateText(body.body, { min: LIMITS.bodyMin, max: LIMITS.bodyMax, multiline: true });
        if (!title.ok || !text.ok) fail('invalid_input', 400);
        let imageIds = Array.isArray(body.imageIds) ? body.imageIds : [];
        if (imageIds.length > LIMITS.imagesPerPost) fail('invalid_input', 400);
        imageIds = [...new Set(imageIds)];
        if (imageIds.some((id) => typeof id !== 'string' || !UUID_RE.test(id))) fail('invalid_input', 400);
        const moderation = moderateContent({ title: title.text, body: text.text });
        if (!moderation.allowed) {
          fail('moderation_blocked', 422, {
            categories: moderation.categories.map(({ id, label }) => ({ id, label })),
            suggestion: moderation.suggestion,
          });
        }
        await runMaintenance(nowDate);
        const deviceCount = await countRows('comment_posts', 'id', { device_hash: device.hash, created_day: today });
        if (deviceCount >= LIMITS.postsPerDeviceDay) {
          const existingRows = unwrap(await db.from('comment_posts').select('id,tag,title,body').eq('device_hash', device.hash).eq('created_day', today).limit(1)) || [];
          const existing = existingRows[0];
          if (existing && existing.tag === tag && existing.title === title.text && existing.body === text.text) {
            return json({ ok: true, postId: existing.id, duplicate: true });
          }
          fail('daily_post_limit', 409);
        }
        const ipCount = await countRows('comment_posts', 'id', { ip_hash: ipHash, created_day: today });
        if (ipCount >= LIMITS.postsPerIpDay) fail('rate_limited', 429);

        if (imageIds.length) {
          const rows = unwrap(await db.from('comment_images').select('id,device_hash,post_id,status,created_at').in('id', imageIds).limit(10)) || [];
          const byId = new Map(rows.map((row) => [row.id, row]));
          for (const imageId of imageIds) {
            const row = byId.get(imageId);
            const fresh = row && (nowDate.getTime() - Date.parse(row.created_at)) <= LIMITS.pendingImageTtlMs;
            if (!row || row.device_hash !== device.hash || row.status !== 'pending' || row.post_id || !fresh) fail('invalid_input', 400);
          }
        }

        const id = crypto.randomUUID();
        const inserted = await db.from('comment_posts').insert({
          id,
          device_hash: device.hash,
          ip_hash: ipHash,
          created_day: today,
          created_at: nowIso,
          tag,
          title: title.text,
          body: text.text,
          status: 'active',
          curated_day: null,
          curated_until_day: null,
          report_count: 0,
          moderation: moderation.summary,
        });
        if (inserted?.error) {
          if (inserted.error.code === '23505') {
            const existingRows = unwrap(await db.from('comment_posts').select('id,tag,title,body').eq('device_hash', device.hash).eq('created_day', today).limit(1)) || [];
            const existing = existingRows[0];
            if (existing && existing.tag === tag && existing.title === title.text && existing.body === text.text) {
              return json({ ok: true, postId: existing.id, duplicate: true });
            }
            fail('daily_post_limit', 409);
          }
          dbFail(inserted.error);
        }
        if (imageIds.length) {
          const updated = await db.from('comment_images')
            .update({ status: 'attached', post_id: id })
            .in('id', imageIds)
            .eq('device_hash', device.hash)
            .eq('status', 'pending');
          if (updated?.error) {
            await deletePostsCascade([id]);
            dbFail(updated.error);
          }
        }
        return json({ ok: true, postId: id }, 201);
      }

      const postAction = path.match(/^\/posts\/([0-9a-f-]{36})\/(like|replies)$/);
      if (postAction && UUID_RE.test(postAction[1])) {
        const postId = postAction[1];
        if (postAction[2] === 'like') {
          if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed', requestId }, 405, { allow: 'POST' });
          const device = await resolveDevice(request, true);
          const body = await readJson(request);
          if (body.action !== 'like' && body.action !== 'unlike') fail('invalid_input', 400);
          await runMaintenance(nowDate);
          const post = await fetchVisiblePost(postId, today);
          if (!post) fail('not_found', 404);
          if (body.action === 'like') {
            const existing = unwrap(await db.from('comment_likes').select('post_id').eq('post_id', postId).eq('device_hash', device.hash).limit(1)) || [];
            if (existing.length) return json({ ok: true, action: 'like', liked: true });
            const deviceCount = await countRows('comment_likes', 'post_id', { device_hash: device.hash, created_day: today });
            if (deviceCount >= LIMITS.likesPerDeviceDay) fail('rate_limited', 429);
            const ipCount = await countRows('comment_likes', 'post_id', { ip_hash: ipHash, created_day: today });
            if (ipCount >= LIMITS.likesPerIpDay) fail('rate_limited', 429);
            const inserted = await db.from('comment_likes').insert({
              post_id: postId,
              device_hash: device.hash,
              ip_hash: ipHash,
              created_day: today,
              created_at: nowIso,
            });
            if (inserted?.error && inserted.error.code !== '23505') dbFail(inserted.error);
            return json({ ok: true, action: 'like', liked: true });
          }
          const deleted = await db.from('comment_likes').delete().eq('post_id', postId).eq('device_hash', device.hash);
          if (deleted?.error) dbFail(deleted.error);
          return json({ ok: true, action: 'unlike', liked: false });
        }
        if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed', requestId }, 405, { allow: 'POST' });
        const device = await resolveDevice(request, true);
        const body = await readJson(request);
        const text = validateText(body.body, { min: LIMITS.replyMin, max: LIMITS.replyMax, multiline: true });
        if (!text.ok) fail('invalid_input', 400);
        const moderation = moderateContent({ body: text.text });
        if (!moderation.allowed) {
          fail('moderation_blocked', 422, {
            categories: moderation.categories.map(({ id, label }) => ({ id, label })),
            suggestion: moderation.suggestion,
          });
        }
        await runMaintenance(nowDate);
        const post = await fetchVisiblePost(postId, today);
        if (!post) fail('not_found', 404);
        const deviceCount = await countRows('comment_replies', 'id', { device_hash: device.hash, created_day: today });
        if (deviceCount >= LIMITS.repliesPerDeviceDay) fail('rate_limited', 429);
        const ipCount = await countRows('comment_replies', 'id', { ip_hash: ipHash, created_day: today });
        if (ipCount >= LIMITS.repliesPerIpDay) fail('rate_limited', 429);
        const replyId = crypto.randomUUID();
        const inserted = await db.from('comment_replies').insert({
          id: replyId,
          post_id: postId,
          device_hash: device.hash,
          ip_hash: ipHash,
          created_day: today,
          created_at: nowIso,
          body: text.text,
          status: 'active',
          report_count: 0,
          moderation: moderation.summary,
        });
        if (inserted?.error) dbFail(inserted.error);
        return json({ ok: true, replyId }, 201);
      }

      if (path === '/reports' && request.method === 'POST') {
        const device = await resolveDevice(request, true);
        const body = await readJson(request);
        if (body.targetType !== 'post' && body.targetType !== 'reply') fail('invalid_input', 400);
        if (typeof body.targetId !== 'string' || !UUID_RE.test(body.targetId)) fail('invalid_input', 400);
        await runMaintenance(nowDate);
        const reportCount = await countRows('comment_reports', 'target_id', { device_hash: device.hash, created_day: today });
        if (reportCount >= LIMITS.reportsPerDeviceDay) fail('rate_limited', 429);
        let target;
        if (body.targetType === 'post') {
          target = await fetchVisiblePost(body.targetId, today);
          if (!target) fail('not_found', 404);
        } else {
          const replies = unwrap(await db.from('comment_replies').select('id,post_id,status').eq('id', body.targetId).limit(1)) || [];
          if (!replies.length || replies[0].status !== 'active') fail('not_found', 404);
          const parent = await fetchVisiblePost(replies[0].post_id, today);
          if (!parent) fail('not_found', 404);
          target = replies[0];
        }
        const existing = unwrap(await db.from('comment_reports').select('target_id').eq('target_type', body.targetType).eq('target_id', body.targetId).eq('device_hash', device.hash).limit(1)) || [];
        if (existing.length) return json({ ok: true, alreadyReported: true, hidden: false });
        const inserted = await db.from('comment_reports').insert({
          target_type: body.targetType,
          target_id: body.targetId,
          device_hash: device.hash,
          created_day: today,
          created_at: nowIso,
        });
        if (inserted?.error) {
          if (inserted.error.code === '23505') return json({ ok: true, alreadyReported: true, hidden: false });
          dbFail(inserted.error);
        }
        const total = await countRows('comment_reports', 'target_id', { target_type: body.targetType, target_id: body.targetId });
        const hide = total >= LIMITS.reportHideThreshold;
        const table = body.targetType === 'post' ? 'comment_posts' : 'comment_replies';
        const updated = await db.from(table).update({ report_count: total, ...(hide ? { status: 'hidden' } : {}) }).eq('id', body.targetId);
        if (updated?.error) dbFail(updated.error);
        return json({ ok: true, hidden: hide });
      }

      if (path === '/admin/hidden' && request.method === 'GET') {
        await requireAdmin(request);
        const posts = unwrap(await db.from('comment_posts').select('id,created_day,created_at,tag,title,body,curated_day,curated_until_day,report_count,moderation').eq('status', 'hidden').order('created_at', { ascending: false }).limit(100)) || [];
        const replies = unwrap(await db.from('comment_replies').select('id,post_id,created_day,created_at,body,report_count,moderation').eq('status', 'hidden').order('created_at', { ascending: false }).limit(200)) || [];
        return json({
          ok: true,
          hiddenPosts: posts.map((row) => ({
            id: row.id, tag: row.tag, tagLabel: TAG_LABELS[row.tag] || row.tag, title: row.title, body: row.body,
            createdAt: row.created_at, createdDay: row.created_day, curatedDay: row.curated_day || null,
            curatedUntilDay: row.curated_until_day || null, reportCount: row.report_count,
          })),
          hiddenReplies: replies.map((row) => ({
            id: row.id, postId: row.post_id, body: row.body, createdAt: row.created_at,
            createdDay: row.created_day, reportCount: row.report_count,
          })),
        });
      }

      const adminPostRestore = path.match(/^\/admin\/posts\/([0-9a-f-]{36})\/restore$/);
      if (adminPostRestore && UUID_RE.test(adminPostRestore[1]) && request.method === 'POST') {
        await requireAdmin(request);
        const id = adminPostRestore[1];
        const rows = unwrap(await db.from('comment_posts').select('id,status,created_day,curated_until_day').eq('id', id).limit(1)) || [];
        if (!rows.length) fail('not_found', 404);
        const row = rows[0];
        if (row.status !== 'hidden') return json({ ok: true, status: row.status });
        let nextStatus;
        if (typeof row.curated_until_day === 'string' && row.curated_until_day >= today) nextStatus = 'curated';
        else if (row.created_day === today) nextStatus = 'active';
        else fail('restore_expired', 409);
        const updated = await db.from('comment_posts').update({ status: nextStatus, report_count: 0 }).eq('id', id);
        if (updated?.error) dbFail(updated.error);
        const cleared = await db.from('comment_reports').delete().eq('target_type', 'post').eq('target_id', id);
        if (cleared?.error) dbFail(cleared.error);
        return json({ ok: true, status: nextStatus });
      }

      const adminPost = path.match(/^\/admin\/posts\/([0-9a-f-]{36})$/);
      if (adminPost && UUID_RE.test(adminPost[1]) && request.method === 'DELETE') {
        await requireAdmin(request);
        const rows = unwrap(await db.from('comment_posts').select('id').eq('id', adminPost[1]).limit(1)) || [];
        if (!rows.length) fail('not_found', 404);
        await deletePostsCascade([adminPost[1]]);
        return json({ ok: true });
      }

      const adminReplyRestore = path.match(/^\/admin\/replies\/([0-9a-f-]{36})\/restore$/);
      if (adminReplyRestore && UUID_RE.test(adminReplyRestore[1]) && request.method === 'POST') {
        await requireAdmin(request);
        const id = adminReplyRestore[1];
        const rows = unwrap(await db.from('comment_replies').select('id,post_id,status').eq('id', id).limit(1)) || [];
        if (!rows.length) fail('not_found', 404);
        if (rows[0].status !== 'hidden') return json({ ok: true, status: rows[0].status });
        const parent = await fetchVisiblePost(rows[0].post_id, today);
        if (!parent) fail('restore_expired', 409);
        const updated = await db.from('comment_replies').update({ status: 'active', report_count: 0 }).eq('id', id);
        if (updated?.error) dbFail(updated.error);
        const cleared = await db.from('comment_reports').delete().eq('target_type', 'reply').eq('target_id', id);
        if (cleared?.error) dbFail(cleared.error);
        return json({ ok: true, status: 'active' });
      }

      const adminReply = path.match(/^\/admin\/replies\/([0-9a-f-]{36})$/);
      if (adminReply && UUID_RE.test(adminReply[1]) && request.method === 'DELETE') {
        await requireAdmin(request);
        const rows = unwrap(await db.from('comment_replies').select('id').eq('id', adminReply[1]).limit(1)) || [];
        if (!rows.length) fail('not_found', 404);
        const cleared = await db.from('comment_reports').delete().eq('target_type', 'reply').eq('target_id', adminReply[1]);
        if (cleared?.error) dbFail(cleared.error);
        const removed = await db.from('comment_replies').delete().eq('id', adminReply[1]);
        if (removed?.error) dbFail(removed.error);
        return json({ ok: true });
      }

      return json({ ok: false, error: 'not_found', requestId }, 404);
    } catch (error) {
      if (error instanceof AppError) {
        return json({ ok: false, error: error.code, ...error.extra, requestId }, error.status);
      }
      console.error('comments_function_error', requestId, error?.name || 'Error');
      return json({ ok: false, error: 'service_unavailable', requestId }, 503);
    }
  };
}

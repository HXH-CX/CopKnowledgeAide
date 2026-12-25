/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../supabase/functions/comments-api/app.mjs';
import { LIMITS } from '../../supabase/functions/comments-api/rules.mjs';
import { createFakeBackend } from '../../dev/fakeCommentsBackend.mjs';

const ORIGIN = 'https://cop-quiz-f75gxhr5rba.qoder.zone';
const DEV_A = 'a'.repeat(32);
const DEV_B = 'b'.repeat(32);
const DEV_C = 'c'.repeat(32);
const DEV_D = 'd'.repeat(32);
const DEV_E = 'e'.repeat(32);
const DEV_F = 'f'.repeat(32);
const DEV_R = '1'.repeat(32);
const DEV_X = '2'.repeat(32);

function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`./fixtures/comments/${name}`, import.meta.url)));
}

function setup(env: Record<string, string> = { ADMIN_KEY: 'test-admin-key' }) {
  const backend = createFakeBackend();
  let nowMs = Date.parse('2026-12-25T04:00:00Z');
  const app = createApp({ db: backend.db, storage: backend.storage, env, now: () => new Date(nowMs) });
  return {
    backend,
    app,
    setNow(iso: string) {
      nowMs = Date.parse(iso);
    },
  };
}

interface CallOptions {
  method?: string;
  device?: string;
  body?: Record<string, unknown>;
  rawBody?: Uint8Array;
  contentType?: string;
  origin?: string | null;
  admin?: string;
  ip?: string;
  basePath?: string;
}

let ipCounter = 10;

async function call(app: Awaited<ReturnType<typeof setup>>['app'], path: string, options: CallOptions = {}) {
  const headers = new Headers();
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  if (origin) headers.set('origin', origin);
  if (options.device) headers.set('x-device-id', options.device);
  if (options.admin) headers.set('x-admin-key', options.admin);
  ipCounter += 1;
  headers.set('x-forwarded-for', options.ip || `10.0.0.${ipCounter % 250}`);
  let payload: BodyInit | undefined;
  if (options.rawBody) {
    const copy = new Uint8Array(options.rawBody.byteLength);
    copy.set(options.rawBody);
    payload = copy.buffer;
    if (options.contentType) headers.set('content-type', options.contentType);
  } else if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
    payload = JSON.stringify(options.body);
  }
  const basePath = options.basePath || '/functions/v1/comments-api';
  const response = await app(new Request(`https://demo.supabase.co${basePath}${path}`, {
    method: options.method || 'GET',
    headers,
    body: payload,
  }));
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : new Uint8Array(await response.arrayBuffer());
  return { status: response.status, data, headers: response.headers };
}

function post(app: Awaited<ReturnType<typeof setup>>['app'], device: string, overrides: Record<string, unknown> = {}, ip?: string) {
  return call(app, '/posts', {
    method: 'POST',
    device,
    ip,
    body: { tag: 'question', title: 'Cache 的 tag 位数怎么算？', body: '32 位地址、32KB 数据区、64B 块，算出来是 17 位。', ...overrides },
  });
}

async function createPostId(app: Awaited<ReturnType<typeof setup>>['app'], device: string, overrides: Record<string, unknown> = {}, ip?: string): Promise<string> {
  const response = await post(app, device, overrides, ip);
  expect(response.status).toBe(201);
  return response.data.postId as string;
}

describe('comments API：发帖、回复、点赞、举报与管理员', () => {
  it('每设备每天 1 帖、重复提交幂等、回复/点赞与举报自动隐藏', async () => {
    const { app, backend } = setup();
    const config = await call(app, '/config');
    expect(config.status).toBe(200);
    expect(config.data.adminEnabled).toBe(true);
    expect(config.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const first = await post(app, DEV_A);
    expect(first.status).toBe(201);
    const postId = first.data.postId as string;

    const second = await post(app, DEV_A, { title: '第二条帖子' });
    expect(second.status).toBe(409);
    expect(second.data.error).toBe('daily_post_limit');

    const duplicate = await post(app, DEV_A);
    expect(duplicate.status).toBe(200);
    expect(duplicate.data).toMatchObject({ ok: true, postId, duplicate: true });

    const other = await post(app, DEV_B, { tag: 'bug', title: '模拟考试计时显示异常', body: '刷新后倒计时少了一分钟，复现步骤如上。' });
    expect(other.status).toBe(201);
    const otherId = other.data.postId as string;

    const rejectedReply = await call(app, `/posts/${postId}/replies`, { method: 'POST', device: DEV_B, body: { body: '加 微 信 abc12345 领取答案' } });
    expect(rejectedReply.status).toBe(422);
    expect(rejectedReply.data.error).toBe('moderation_blocked');
    expect(JSON.stringify(rejectedReply.data)).not.toContain('abc12345');

    const reply = await call(app, `/posts/${postId}/replies`, { method: 'POST', device: DEV_B, body: { body: '先算 offset 6 位、index 9 位，再相减。' } });
    expect(reply.status).toBe(201);

    const missingDevice = await call(app, `/posts/${postId}/like`, { method: 'POST', body: { action: 'like' } });
    expect(missingDevice.status).toBe(400);
    expect(missingDevice.data.error).toBe('device_required');

    expect((await call(app, `/posts/${postId}/like`, { method: 'POST', device: DEV_B, body: { action: 'like' } })).status).toBe(200);
    expect((await call(app, `/posts/${postId}/like`, { method: 'POST', device: DEV_B, body: { action: 'like' } })).status).toBe(200);
    let feed = await call(app, '/feed', { device: DEV_B });
    expect(feed.status).toBe(200);
    let mine = feed.data.todayPosts.find((item: { id: string }) => item.id === postId);
    expect(mine).toMatchObject({ likes: 1, repliesCount: 1, likedByMe: true, isMine: false });
    expect(feed.data.quota.canPostToday).toBe(false);
    expect(feed.data.todayPosts.some((item: { id: string; isMine: boolean }) => item.id === otherId && item.isMine)).toBe(true);

    expect((await call(app, `/posts/${postId}/like`, { method: 'POST', device: DEV_B, body: { action: 'unlike' } })).status).toBe(200);
    feed = await call(app, '/feed', { device: DEV_B });
    mine = feed.data.todayPosts.find((item: { id: string }) => item.id === postId);
    expect(mine).toMatchObject({ likes: 0, likedByMe: false, repliesCount: 1 });

    expect((await call(app, '/reports', { method: 'POST', device: DEV_B, body: { targetType: 'post', targetId: postId } })).data.hidden).toBe(false);
    expect((await call(app, '/reports', { method: 'POST', device: DEV_B, body: { targetType: 'post', targetId: postId } })).data.alreadyReported).toBe(true);
    expect((await call(app, '/reports', { method: 'POST', device: DEV_C, body: { targetType: 'post', targetId: postId } })).data.hidden).toBe(false);
    expect((await call(app, '/reports', { method: 'POST', device: DEV_D, body: { targetType: 'post', targetId: postId } })).data.hidden).toBe(true);

    feed = await call(app, '/feed', { device: DEV_A });
    expect(feed.data.todayPosts.some((item: { id: string }) => item.id === postId)).toBe(false);
    expect(feed.data.todayPosts.some((item: { id: string }) => item.id === otherId)).toBe(true);

    expect((await call(app, '/admin/hidden', { admin: 'wrong' })).status).toBe(401);
    expect((await call(app, '/admin/hidden')).status).toBe(401);
    const hidden = await call(app, '/admin/hidden', { admin: 'test-admin-key' });
    expect(hidden.status).toBe(200);
    expect(hidden.data.hiddenPosts).toHaveLength(1);
    expect(hidden.data.hiddenPosts[0].id).toBe(postId);

    const restored = await call(app, `/admin/posts/${postId}/restore`, { method: 'POST', admin: 'test-admin-key' });
    expect(restored.status).toBe(200);
    expect(restored.data.status).toBe('active');
    feed = await call(app, '/feed', { device: DEV_A });
    expect(feed.data.todayPosts.some((item: { id: string }) => item.id === postId)).toBe(true);

    expect((await call(app, `/admin/replies/${reply.data.replyId}`, { method: 'DELETE', admin: 'test-admin-key' })).status).toBe(200);
    expect((await call(app, `/admin/posts/${otherId}`, { method: 'DELETE', admin: 'test-admin-key' })).status).toBe(200);
    feed = await call(app, '/feed', { device: DEV_A });
    expect(feed.data.todayPosts.some((item: { id: string }) => item.id === otherId)).toBe(false);
    expect(backend.state.comment_posts.some((row) => row.id === otherId)).toBe(false);
  });

  it('未配置管理员密钥时管理接口返回 admin_not_configured；强制 Origin 且仅允许白名单来源', async () => {
    const { app } = setup({});
    const deniedConfig = await call(app, '/config');
    expect(deniedConfig.data.adminEnabled).toBe(false);
    const admin = await call(app, '/admin/hidden', { admin: 'anything' });
    expect(admin.status).toBe(503);
    expect(admin.data.error).toBe('admin_not_configured');

    const blocked = await call(app, '/feed', { origin: 'https://evil.example.com', device: DEV_A });
    expect(blocked.status).toBe(403);
    expect(blocked.data.error).toBe('origin_not_allowed');

    const missingOrigin = await call(app, '/feed', { origin: null, device: DEV_A });
    expect(missingOrigin.status).toBe(403);
    expect(missingOrigin.data.error).toBe('origin_not_allowed');

    const preflight = await call(app, '/posts', { method: 'OPTIONS', origin: ORIGIN });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('x-device-id');

    const prefixed = await call(app, '/feed', { device: DEV_A, basePath: '/comments-api' });
    expect(prefixed.status).toBe(200);
    expect(prefixed.data.ok).toBe(true);
  });

  it('所有接口按 IP 分钟/小时限流，写入接口另有更严格限流', async () => {
    const { app, setNow } = setup();
    const ip = '203.0.113.77';
    for (let i = 0; i < LIMITS.ipRequestsPerMinute; i += 1) {
      const response = await call(app, '/config', { ip });
      expect(response.status).toBe(200);
    }
    const limited = await call(app, '/config', { ip });
    expect(limited.status).toBe(429);
    expect(limited.data.error).toBe('rate_limited');
    expect((await call(app, '/config', { ip: '203.0.113.78' })).status).toBe(200);

    setNow('2026-12-25T04:01:10Z');
    expect((await call(app, '/config', { ip })).status).toBe(200);

    const writeIp = '203.0.113.88';
    for (let i = 0; i < LIMITS.ipWritesPerMinute; i += 1) {
      const response = await call(app, '/posts', {
        method: 'POST',
        ip: writeIp,
        device: DEV_A,
        body: { tag: 'other', title: 'x', body: 'x' },
      });
      expect(response.status).toBe(400);
    }
    const writeLimited = await call(app, '/posts', {
      method: 'POST',
      ip: writeIp,
      device: DEV_A,
      body: { tag: 'other', title: 'x', body: 'x' },
    });
    expect(writeLimited.status).toBe(429);
    expect(writeLimited.data.error).toBe('rate_limited');
  });

  it('校验标题/正文/标签/回复长度、每日回复限频与请求体大小', async () => {
    const { app } = setup();
    const postId = await createPostId(app, DEV_A);
    expect((await post(app, DEV_B, { tag: 'other', title: '合法标题' })).status).toBe(400);
    expect((await post(app, DEV_B, { title: 'a' })).status).toBe(400);
    expect((await post(app, DEV_B, { title: '合法标题', body: 'x'.repeat(501) })).status).toBe(400);
    expect((await call(app, `/posts/${postId}/replies`, { method: 'POST', device: DEV_B, body: { body: '' } })).status).toBe(400);
    expect((await call(app, `/posts/${postId}/replies`, { method: 'POST', device: DEV_B, body: { body: 'x'.repeat(301) } })).status).toBe(400);

    for (let i = 0; i < LIMITS.repliesPerDeviceDay; i += 1) {
      const response = await call(app, `/posts/${postId}/replies`, { method: 'POST', device: DEV_R, body: { body: `正常回复第 ${i + 1} 条` } });
      expect(response.status).toBe(201);
    }
    const over = await call(app, `/posts/${postId}/replies`, { method: 'POST', device: DEV_R, body: { body: '第 9 条正常回复' } });
    expect(over.status).toBe(429);
    expect(over.data.error).toBe('rate_limited');

    const badJson = await call(app, '/posts', { method: 'POST', device: DEV_C, rawBody: new TextEncoder().encode('{bad'), contentType: 'application/json' });
    expect(badJson.status).toBe(400);
    const wrongType = await call(app, '/posts', { method: 'POST', device: DEV_C, rawBody: new TextEncoder().encode('{}'), contentType: 'text/plain' });
    expect(wrongType.status).toBe(400);
  });
});

describe('comments API：图片上传与安全隔离', () => {
  it('合法图片上传/绑定/读取，非法文件与越权绑定被拒绝', async () => {
    const { app, backend } = setup();
    const png = fixture('sample.png');
    const uploaded = await call(app, '/images', { method: 'POST', device: DEV_A, rawBody: png, contentType: 'image/png' });
    expect(uploaded.status).toBe(201);
    const imageId = uploaded.data.image.id as string;

    const exif = await call(app, '/images', { method: 'POST', device: DEV_A, rawBody: fixture('sample-exif.jpg'), contentType: 'image/jpeg' });
    expect(exif.status).toBe(422);
    expect(exif.data.error).toBe('invalid_upload');
    const svg = await call(app, '/images', { method: 'POST', device: DEV_A, rawBody: new TextEncoder().encode('<svg></svg>'), contentType: 'image/png' });
    expect(svg.status).toBe(422);

    const tooBig = await call(app, '/images', { method: 'POST', device: DEV_A, rawBody: new Uint8Array(LIMITS.imageUploadBytes + 1), contentType: 'image/png' });
    expect(tooBig.status).toBe(413);

    const stolen = await post(app, DEV_B, { imageIds: [imageId] });
    expect(stolen.status).toBe(400);

    const posted = await post(app, DEV_A, { imageIds: [imageId] });
    expect(posted.status).toBe(201);
    const feed = await call(app, '/feed', { device: DEV_A });
    expect(feed.data.todayPosts[0]).toMatchObject({ id: posted.data.postId, images: [{ id: imageId, width: 32, height: 32 }] });

    const image = await call(app, `/images/${imageId}`);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/png');
    expect(image.headers.get('x-content-type-options')).toBe('nosniff');
    expect(image.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(image.headers.get('content-security-policy')).toContain('sandbox');
    expect(Array.from(image.data as Uint8Array)).toEqual(Array.from(png));
    expect((await call(app, `/images/${imageId}`, { origin: null })).status).toBe(403);

    const pending = await call(app, '/images', { method: 'POST', device: DEV_B, rawBody: fixture('sample.webp'), contentType: 'image/webp' });
    expect(pending.status).toBe(201);
    const pendingId = pending.data.image.id as string;
    expect((await call(app, `/images/${pendingId}`, { method: 'DELETE', device: DEV_A })).status).toBe(404);
    expect((await call(app, `/images/${pendingId}`)).status).toBe(404);
    expect((await call(app, `/images/${pendingId}`, { method: 'DELETE', device: DEV_B })).status).toBe(200);
    expect(backend.objects.has(`comments/${pendingId}.webp`)).toBe(false);

    await call(app, `/admin/posts/${posted.data.postId}`, { method: 'DELETE', admin: 'test-admin-key' });
    expect((await call(app, `/images/${imageId}`)).status).toBe(404);
    expect(backend.objects.size).toBe(0);
  });

  it('过期 pending 图片由维护任务清理并删除 Storage 对象', async () => {
    const { app, backend, setNow } = setup();
    const uploaded = await call(app, '/images', { method: 'POST', device: DEV_A, rawBody: fixture('sample.webp'), contentType: 'image/webp' });
    expect(uploaded.status).toBe(201);
    const objectPath = `comments/${uploaded.data.image.id}.webp`;
    expect(backend.objects.has(objectPath)).toBe(true);
    setNow('2026-12-25T06:00:00Z');
    const maintenance = await call(app, '/maintenance', { method: 'POST' });
    expect(maintenance.status).toBe(200);
    expect(maintenance.data.removedPendingImages).toBe(1);
    expect(backend.objects.has(objectPath)).toBe(false);
    expect(backend.state.comment_images).toHaveLength(0);
  });
});

describe('comments API：每日清理与 Top3 保留 3 天', () => {
  it('按赞+回复选前 3（同分先发），其余删除；精选保留 3 个自然日且可继续互动', async () => {
    const { app, backend, setNow } = setup();
    setNow('2026-12-25T01:00:00Z');
    const postA = await createPostId(app, DEV_A, { title: '帖子 A 最早', body: '帖子 A 的正常正文内容。' });
    setNow('2026-12-25T02:00:00Z');
    const postB = await createPostId(app, DEV_B, { title: '帖子 B 第二', body: '帖子 B 的正常正文内容。' });
    setNow('2026-12-25T03:00:00Z');
    const postC = await createPostId(app, DEV_C, { title: '帖子 C 最高分', body: '帖子 C 的正常正文内容。' });
    setNow('2026-12-25T04:00:00Z');
    const postD = await createPostId(app, DEV_D, { title: '帖子 D 落选', body: '帖子 D 的正常正文内容。' });

    const like = (device: string, postId: string) => call(app, `/posts/${postId}/like`, { method: 'POST', device, body: { action: 'like' } });
    const reply = (device: string, postId: string, body: string) => call(app, `/posts/${postId}/replies`, { method: 'POST', device, body: { body } });

    await like(DEV_E, postA);
    await reply(DEV_F, postA, 'A 的回复');
    await like(DEV_E, postB);
    await like(DEV_F, postB);
    await like(DEV_E, postC);
    await like(DEV_F, postC);
    await like(DEV_R, postC);
    await like(DEV_E, postD);
    await reply(DEV_F, postD, 'D 的回复');

    setNow('2026-12-25T16:05:00Z');
    const maintenance = await call(app, '/maintenance', { method: 'POST' });
    expect(maintenance.status).toBe(200);
    expect(maintenance.data).toMatchObject({ today: '2026-12-26', curatedPosts: 3, removedPosts: 1 });

    let feed = await call(app, '/feed', { device: DEV_X });
    expect(feed.data.todayPosts).toHaveLength(0);
    expect(feed.data.curated.map((item: { id: string }) => item.id)).toEqual([postC, postA, postB]);
    expect(feed.data.curated[0]).toMatchObject({ curatedDay: '2026-12-25', curatedUntilDay: '2026-12-28', likes: 3, repliesCount: 0 });
    expect(backend.state.comment_posts.some((row) => row.id === postD)).toBe(false);
    expect(backend.state.comment_replies.some((row) => row.post_id === postD)).toBe(false);
    expect(backend.state.comment_likes.some((row) => row.post_id === postD)).toBe(false);

    expect((await like(DEV_X, postC)).status).toBe(200);
    expect((await reply(DEV_X, postC, '精选帖仍可继续回复')).status).toBe(201);
    feed = await call(app, '/feed', { device: DEV_X });
    const curatedC = feed.data.curated.find((item: { id: string }) => item.id === postC);
    expect(curatedC).toMatchObject({ likes: 4, repliesCount: 1 });

    setNow('2026-12-28T04:00:00Z');
    expect((await call(app, '/maintenance', { method: 'POST' })).data.removedPosts).toBe(0);
    feed = await call(app, '/feed', { device: DEV_X });
    expect(feed.data.curated).toHaveLength(3);

    setNow('2026-12-28T16:05:00Z');
    const expired = await call(app, '/maintenance', { method: 'POST' });
    expect(expired.data.removedPosts).toBe(3);
    feed = await call(app, '/feed', { device: DEV_X });
    expect(feed.data.curated).toHaveLength(0);
    expect(backend.state.comment_posts).toHaveLength(0);
    expect(backend.state.comment_likes).toHaveLength(0);
    expect(backend.state.comment_replies).toHaveLength(0);
  });
});

describe('comments API：每周匿名排行榜', () => {
  it('上报校验与规则审核、排序、分数单调更新、修改昵称、退出与跨周清理', async () => {
    const { app, backend, setNow } = setup();
    let res = await call(app, '/leaderboard');
    expect(res.status).toBe(200);
    expect(res.data.weekStart).toBe('2026-12-21');
    expect(res.data.weekEnd).toBe('2026-12-27');
    expect(res.data.entries).toEqual([]);
    expect(res.data.me).toBeNull();
    expect(res.data.limits).toMatchObject({ top: 50, nicknameMin: 2, nicknameMax: 12, dailyCap: 100, weeklyCap: 700 });

    const missing = await call(app, '/leaderboard/report', { method: 'POST', body: { nickname: '小明', score: 10, days: 1, streakDays: 1 } });
    expect(missing.status).toBe(400);
    expect(missing.data.error).toBe('device_required');

    const blocked = await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body: { nickname: '加微信abc', score: 10, days: 1, streakDays: 1 } });
    expect(blocked.status).toBe(422);
    expect(blocked.data.error).toBe('moderation_blocked');
    expect(JSON.stringify(blocked.data)).not.toContain('加微信abc');

    for (const body of [
      { nickname: '小', score: 10, days: 1, streakDays: 1 },
      { nickname: '小明小明小明小明小明小明小明', score: 10, days: 1, streakDays: 1 },
      { nickname: '😀😀', score: 10, days: 1, streakDays: 1 },
      { nickname: '小明', score: 0, days: 1, streakDays: 1 },
      { nickname: '小明', score: 101, days: 1, streakDays: 1 },
      { nickname: '小明', score: 150, days: 1, streakDays: 1 },
      { nickname: '小明', score: 2, days: 3, streakDays: 1 },
      { nickname: '小明', score: 10, days: 8, streakDays: 1 },
      { nickname: '小明', score: 10, days: 1, streakDays: 61 },
      { nickname: '小明', score: 10.5, days: 1, streakDays: 1 },
    ]) {
      const invalid = await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body });
      expect(invalid.status, JSON.stringify(body)).toBe(400);
      expect(invalid.data.error).toBe('invalid_input');
    }

    const first = await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body: { nickname: '小明', score: 120, days: 2, streakDays: 3 } });
    expect(first.status).toBe(200);
    expect(first.data.weekStart).toBe('2026-12-21');
    expect(first.data.weekEnd).toBe('2026-12-27');
    expect(first.data.entry).toMatchObject({ nickname: '小明', score: 120, days: 2, streakDays: 3, rank: null, isMe: true });
    expect(first.data.entry).not.toHaveProperty('deviceHash');
    expect(JSON.stringify(first.data)).not.toContain(DEV_A);

    expect((await call(app, '/leaderboard/report', { method: 'POST', device: DEV_B, body: { nickname: '学霸', score: 150, days: 2, streakDays: 5 } })).status).toBe(200);
    expect((await call(app, '/leaderboard/report', { method: 'POST', device: DEV_C, body: { nickname: '小测', score: 120, days: 3, streakDays: 1 } })).status).toBe(200);

    res = await call(app, '/leaderboard', { device: DEV_A });
    expect(res.status).toBe(200);
    expect(res.data.entries.map((entry: { rank: number; nickname: string; score: number }) => [entry.rank, entry.nickname, entry.score])).toEqual([
      [1, '学霸', 150],
      [2, '小测', 120],
      [3, '小明', 120],
    ]);
    expect(res.data.entries[2]).toMatchObject({ rank: 3, isMe: true });
    expect(res.data.entries[0]).toMatchObject({ rank: 1, isMe: false });
    expect(res.data.me).toMatchObject({ rank: 3, nickname: '小明', score: 120, days: 2, streakDays: 3, isMe: true });
    expect(JSON.stringify(res.data)).not.toContain('device_hash');
    expect(JSON.stringify(res.data)).not.toContain('ip_hash');

    const anonymousView = await call(app, '/leaderboard');
    expect(anonymousView.data.me).toBeNull();
    expect(anonymousView.data.entries.every((entry: { isMe: boolean }) => entry.isMe === false)).toBe(true);

    const lower = await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body: { nickname: '新小明', score: 30, days: 1, streakDays: 0 } });
    expect(lower.status).toBe(200);
    expect(lower.data.entry).toMatchObject({ nickname: '新小明', score: 120, days: 2, streakDays: 3, isMe: true });

    const blockedRename = await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body: { nickname: '免费代考', score: 130, days: 2, streakDays: 3 } });
    expect(blockedRename.status).toBe(422);
    res = await call(app, '/leaderboard', { device: DEV_A });
    expect(res.data.me).toMatchObject({ nickname: '新小明', score: 120 });

    const higher = await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body: { nickname: '新小明', score: 200, days: 2, streakDays: 4 } });
    expect(higher.status).toBe(200);
    expect(higher.data.entry).toMatchObject({ score: 200, days: 2, streakDays: 4 });
    res = await call(app, '/leaderboard', { device: DEV_A });
    expect(res.data.entries[0]).toMatchObject({ rank: 1, nickname: '新小明', score: 200, isMe: true });

    const removed = await call(app, '/leaderboard/me', { method: 'DELETE', device: DEV_A });
    expect(removed.status).toBe(200);
    res = await call(app, '/leaderboard', { device: DEV_A });
    expect(res.data.me).toBeNull();
    expect(res.data.entries.map((entry: { nickname: string }) => entry.nickname)).toEqual(['学霸', '小测']);

    setNow('2026-12-28T04:00:00Z');
    res = await call(app, '/leaderboard', { device: DEV_A });
    expect(res.data.weekStart).toBe('2026-12-28');
    expect(res.data.weekEnd).toBe('2027-01-03');
    expect(res.data.entries).toEqual([]);
    expect(res.data.me).toBeNull();

    expect((await call(app, '/leaderboard/report', { method: 'POST', device: DEV_B, body: { nickname: '学霸', score: 40, days: 1, streakDays: 1 } })).status).toBe(200);
    setNow('2027-01-05T04:00:00Z');
    const maintenance = await call(app, '/maintenance', { method: 'POST' });
    expect(maintenance.status).toBe(200);
    expect(backend.state.leaderboard_entries.some((row) => row.week_start === '2026-12-21')).toBe(false);
    expect(backend.state.leaderboard_entries.some((row) => row.week_start === '2026-12-28')).toBe(true);
  });

  it('最多返回前 50 名，未入榜时仍返回我的成绩且不暴露设备哈希', async () => {
    const { app, backend } = setup();
    expect((await call(app, '/leaderboard/report', { method: 'POST', device: DEV_A, body: { nickname: '小明', score: 10, days: 1, streakDays: 1 } })).status).toBe(200);
    const own = backend.state.leaderboard_entries.find((row) => row.device_hash !== 'seed');
    for (let index = 0; index < 55; index += 1) {
      backend.state.leaderboard_entries.push({
        week_start: '2026-12-21',
        device_hash: `device-${index}`,
        ip_hash: `ip-${index}`,
        nickname: `同学${String(index).padStart(2, '0')}`,
        score: 20 + index,
        days: 1,
        streak_days: 1,
        created_at: '2026-12-25T04:00:00.000Z',
        updated_at: '2026-12-25T04:00:00.000Z',
      });
    }
    const res = await call(app, '/leaderboard', { device: DEV_A });
    expect(res.status).toBe(200);
    expect(res.data.entries).toHaveLength(50);
    expect(res.data.entries[0]).toMatchObject({ rank: 1, score: 74 });
    expect(res.data.entries[49]).toMatchObject({ rank: 50, score: 25 });
    expect(res.data.me).toMatchObject({ rank: null, nickname: '小明', score: 10, isMe: true });
    expect(res.data.entries.some((entry: { isMe: boolean }) => entry.isMe)).toBe(false);
    expect(own).toBeTruthy();
  });
});

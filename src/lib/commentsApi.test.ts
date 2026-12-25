import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CommentsApiError,
  adminDeleteCommentPost,
  clearCommentsCache,
  commentsErrorMessage,
  createCommentPost,
  fetchCommentsConfig,
  fetchCommentsFeed,
  fetchLeaderboard,
  deleteLeaderboardEntry,
  getCachedCommentsAdminEnabled,
  getCachedCommentsFeed,
  getCachedLeaderboard,
  clearLeaderboardCache,
  getCommentsConfig,
  leaderboardErrorMessage,
  reportLeaderboard,
  uploadCommentImage,
} from './commentsApi';
import { COMMENTS_DEVICE_KEY } from './commentsDevice';
import { beijingDayKey } from '../core/commentsRules';

const OK_FEED = {
  ok: true,
  today: '2026-12-25',
  serverNow: '2026-12-25T03:00:00.000Z',
  quota: { deviceReady: true, canPostToday: true, postsToday: 0, maxPostsPerDay: 1 },
  limits: {},
  tags: [],
  todayPosts: [],
  curated: [],
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
}

beforeEach(() => {
  vi.stubEnv('VITE_COMMENTS_API_URL', 'https://example.supabase.co/functions/v1/comments-api/');
  vi.stubEnv('VITE_COMMENTS_ANON_KEY', 'sb_publishable_test');
  clearCommentsCache();
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('commentsApi', () => {
  it('未配置环境变量时返回 null，配置后去掉末尾斜杠', () => {
    vi.stubEnv('VITE_COMMENTS_API_URL', '');
    vi.stubEnv('VITE_COMMENTS_ANON_KEY', '');
    expect(getCommentsConfig()).toBeNull();

    vi.stubEnv('VITE_COMMENTS_API_URL', 'https://example.supabase.co/functions/v1/comments-api///');
    vi.stubEnv('VITE_COMMENTS_ANON_KEY', ' sb_publishable_test ');
    expect(getCommentsConfig()).toEqual({
      apiUrl: 'https://example.supabase.co/functions/v1/comments-api',
      anonKey: 'sb_publishable_test',
    });
  });

  it('请求携带 apikey、Bearer 与匿名设备标识，并解析 feed', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(OK_FEED));
    vi.stubGlobal('fetch', fetchMock);
    const feed = await fetchCommentsFeed();
    expect(feed.today).toBe('2026-12-25');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/functions/v1/comments-api/feed');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('omit');
    const headers = init.headers as Headers;
    expect(headers.get('apikey')).toBe('sb_publishable_test');
    expect(headers.get('Authorization')).toBe('Bearer sb_publishable_test');
    expect(headers.get('X-Device-Id')).toMatch(/^[a-f0-9]{32}$/);
    expect(headers.get('X-Device-Id')).toBe(localStorage.getItem(COMMENTS_DEVICE_KEY));
  });

  it('图片上传使用原始二进制与 Content-Type，不设置 JSON 头', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ ok: true, image: { id: 'img-1', mime: 'image/webp', width: 32, height: 32, size: 100 } }, 201),
    );
    vi.stubGlobal('fetch', fetchMock);
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
    const result = await uploadCommentImage(blob, 'image/webp');
    expect(result.image.id).toBe('img-1');

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe(blob);
    const headers = init.headers as Headers;
    expect(headers.get('Content-Type')).toBe('image/webp');
  });

  it('解析审核拒绝错误并映射为建议文案', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          ok: false,
          error: 'moderation_blocked',
          categories: [{ id: 'ads', label: '广告/代考引流' }],
          suggestion: '请先修改内容后重试。',
        },
        422,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    let caught: unknown;
    try {
      await createCommentPost({ tag: 'question', title: '测试', body: '测试内容', imageIds: [] });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CommentsApiError);
    const apiError = caught as CommentsApiError;
    expect(apiError.code).toBe('moderation_blocked');
    expect(apiError.status).toBe(422);
    expect(apiError.categories).toEqual([{ id: 'ads', label: '广告/代考引流' }]);
    expect(commentsErrorMessage(apiError)).toBe('请先修改内容后重试。');
  });

  it('网络失败与非法响应返回稳定错误码', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    await expect(fetchCommentsFeed()).rejects.toMatchObject({ code: 'network', status: 0 });

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ ok: false }, 200)));
    await expect(fetchCommentsFeed()).rejects.toMatchObject({ code: 'invalid_response', status: 200 });

    expect(commentsErrorMessage(new Error('x'))).toBe('操作失败，请稍后重试。');
    expect(commentsErrorMessage(new CommentsApiError('daily_post_limit', 409))).toContain('每天只能发布 1 条新帖');
  });

  it('管理接口传递 X-Admin-Key 并使用 DELETE 方法', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    await adminDeleteCommentPost('post-1', 'secret-key');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/functions/v1/comments-api/admin/posts/post-1');
    expect(init.method).toBe('DELETE');
    expect((init.headers as Headers).get('X-Admin-Key')).toBe('secret-key');
  });

  it('仅缓存当日 feed 与配置，跨日或清理后失效', async () => {
    const today = beijingDayKey();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ ...OK_FEED, today })));
    await fetchCommentsFeed();
    expect(getCachedCommentsFeed()?.today).toBe(today);

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ ok: true, adminEnabled: true, limits: {}, tags: [] })));
    await fetchCommentsConfig();
    expect(getCachedCommentsAdminEnabled()).toBe(true);

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ ...OK_FEED, today: '2000-01-01' })));
    await fetchCommentsFeed();
    expect(getCachedCommentsFeed()).toBeNull();

    clearCommentsCache();
    expect(getCachedCommentsAdminEnabled()).toBeNull();
  });
});

describe('leaderboardApi', () => {
  function board(overrides: Record<string, unknown> = {}) {
    return {
      ok: true,
      today: '2026-12-25',
      weekStart: '2026-12-21',
      weekEnd: '2026-12-27',
      entries: [{ rank: 1, nickname: '小明', score: 120, days: 2, streakDays: 3, updatedAt: '2026-12-25T04:00:00.000Z', isMe: false }],
      me: null,
      limits: { top: 50, nicknameMin: 2, nicknameMax: 12, dailyCap: 100, weeklyCap: 700, reportsPerDeviceDay: 20, maxStreakDays: 60 },
      serverNow: '2026-12-25T04:00:00.000Z',
      ...overrides,
    };
  }

  it('获取排行榜后按周缓存，跨周或手动清理后失效', async () => {
    clearLeaderboardCache();
    const fetchMock = vi.fn(async () => jsonResponse(board()));
    vi.stubGlobal('fetch', fetchMock);
    const data = await fetchLeaderboard();
    expect(data.entries[0].nickname).toBe('小明');
    expect(getCachedLeaderboard()?.weekStart).toBe('2026-12-21');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/functions/v1/comments-api/leaderboard');
    expect(init.method).toBe('GET');
    expect((init.headers as Headers).get('X-Device-Id')).toMatch(/^[a-f0-9]{32}$/);

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(board({ weekStart: '2000-01-03', weekEnd: '2000-01-09' }))));
    await fetchLeaderboard();
    expect(getCachedLeaderboard()).toBeNull();

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(board())));
    await fetchLeaderboard();
    clearLeaderboardCache();
    expect(getCachedLeaderboard()).toBeNull();
  });

  it('上报与退出使用对应方法与 JSON 体，并更新缓存', async () => {
    clearLeaderboardCache();
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/leaderboard')) return jsonResponse(board());
      if (url.endsWith('/leaderboard/me')) return jsonResponse({ ok: true, weekStart: '2026-12-21', removed: true });
      return jsonResponse({
        ok: true,
        weekStart: '2026-12-21',
        weekEnd: '2026-12-27',
        entry: { rank: null, nickname: '小明', score: 150, days: 2, streakDays: 4, updatedAt: '2026-12-25T05:00:00.000Z', isMe: true },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    await fetchLeaderboard();

    const reported = await reportLeaderboard({ nickname: '小明', score: 150, days: 2, streakDays: 4 });
    expect(reported.entry).toMatchObject({ nickname: '小明', score: 150, isMe: true });
    const reportCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/leaderboard/report')) as unknown as [string, RequestInit];
    expect(reportCall[1].method).toBe('POST');
    expect(JSON.parse(String(reportCall[1].body))).toEqual({ nickname: '小明', score: 150, days: 2, streakDays: 4 });
    expect(getCachedLeaderboard()?.me).toMatchObject({ nickname: '小明', score: 150, isMe: true });

    await deleteLeaderboardEntry();
    const deleteCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/leaderboard/me')) as unknown as [string, RequestInit];
    expect(deleteCall[1].method).toBe('DELETE');
    expect(getCachedLeaderboard()?.me).toBeNull();
    expect(getCachedLeaderboard()?.entries[0]).toMatchObject({ rank: 1, isMe: false });
  });

  it('排行榜错误映射为中文提示', () => {
    expect(leaderboardErrorMessage(new CommentsApiError('moderation_blocked', 422, { suggestion: '请修改昵称。' }))).toBe('请修改昵称。');
    expect(leaderboardErrorMessage(new CommentsApiError('rate_limited', 429))).toContain('频繁');
    expect(leaderboardErrorMessage(new CommentsApiError('not_configured', 0))).toContain('尚未开放');
    expect(leaderboardErrorMessage(new CommentsApiError('invalid_input', 400))).toContain('2–12');
    expect(leaderboardErrorMessage(new Error('x'))).toBe('操作失败，请稍后重试。');
  });
});

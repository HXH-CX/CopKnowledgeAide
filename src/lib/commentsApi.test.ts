import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CommentsApiError,
  adminDeleteCommentPost,
  clearCommentsCache,
  commentsErrorMessage,
  createCommentPost,
  fetchCommentsConfig,
  fetchCommentsFeed,
  getCachedCommentsAdminEnabled,
  getCachedCommentsFeed,
  getCommentsConfig,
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

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CommentsPage from './CommentsPage';
import {
  CommentsApiError,
  adminRestoreCommentPost,
  createCommentPost,
  fetchAdminHidden,
  fetchCommentsConfig,
  fetchCommentsFeed,
  getCachedCommentsFeed,
  runCommentsMaintenance,
  setCommentLike,
} from '../lib/commentsApi';
import type { AdminHiddenData, CommentLimits, CommentPost, CommentsFeed } from '../lib/commentsApi';

vi.mock('../lib/commentsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/commentsApi')>();
  return {
    ...actual,
    getCommentsConfig: vi.fn(() => ({ apiUrl: 'http://127.0.0.1:8787', anonKey: 'test-key' })),
    getCachedCommentsFeed: vi.fn(() => null),
    getCachedCommentsAdminEnabled: vi.fn(() => null),
    fetchCommentsConfig: vi.fn(),
    runCommentsMaintenance: vi.fn(async () => {}),
    fetchCommentsFeed: vi.fn(),
    createCommentPost: vi.fn(),
    setCommentLike: vi.fn(async () => {}),
    createCommentReply: vi.fn(async () => ({ ok: true, replyId: 'reply-new' })),
    reportCommentTarget: vi.fn(async () => ({ ok: true, hidden: false })),
    uploadCommentImage: vi.fn(),
    deletePendingCommentImage: vi.fn(async () => {}),
    fetchAdminHidden: vi.fn(),
    adminRestoreCommentPost: vi.fn(async () => {}),
    adminRestoreCommentReply: vi.fn(async () => {}),
    adminDeleteCommentPost: vi.fn(async () => {}),
    adminDeleteCommentReply: vi.fn(async () => {}),
  };
});

const LIMITS: CommentLimits = {
  titleMin: 2,
  titleMax: 50,
  bodyMin: 2,
  bodyMax: 500,
  replyMin: 1,
  replyMax: 300,
  imagesPerPost: 2,
  imageBytes: 1024 * 1024,
  imageMinSide: 16,
  imageMaxSide: 1600,
  reportHideThreshold: 3,
  topPostsPerDay: 3,
  curatedKeepDays: 3,
  maxCurated: 9,
  postsPerDeviceDay: 1,
};

const TAGS = [
  { value: 'bug' as const, label: 'Bug 反馈' },
  { value: 'question' as const, label: '题目讨论' },
  { value: 'suggestion' as const, label: '建议' },
];

function makePost(overrides: Partial<CommentPost> = {}): CommentPost {
  return {
    id: 'post-1',
    tag: 'question',
    tagLabel: '题目讨论',
    title: '今日帖子标题',
    body: '今日帖子正文内容',
    createdAt: '2026-12-25T03:00:00.000Z',
    createdDay: '2026-12-25',
    status: 'active',
    curatedDay: null,
    curatedUntilDay: null,
    likes: 0,
    repliesCount: 0,
    likedByMe: false,
    reportedByMe: false,
    isMine: false,
    images: [],
    replies: [],
    ...overrides,
  };
}

function makeFeed(overrides: Partial<CommentsFeed> = {}): CommentsFeed {
  return {
    ok: true,
    today: '2026-12-25',
    serverNow: '2026-12-25T03:00:00.000Z',
    quota: { deviceReady: true, canPostToday: true, postsToday: 0, maxPostsPerDay: 1 },
    limits: LIMITS,
    tags: TAGS,
    todayPosts: [],
    curated: [],
    ...overrides,
  };
}

const EMPTY_HIDDEN: AdminHiddenData = { ok: true, hiddenPosts: [], hiddenReplies: [] };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCachedCommentsFeed).mockReturnValue(null);
  vi.mocked(fetchCommentsConfig).mockResolvedValue({ ok: true, adminEnabled: true, limits: LIMITS, tags: TAGS });
  vi.mocked(runCommentsMaintenance).mockResolvedValue();
  vi.mocked(fetchCommentsFeed).mockResolvedValue(makeFeed());
  vi.mocked(createCommentPost).mockResolvedValue({ ok: true, postId: 'post-new' });
  vi.mocked(fetchAdminHidden).mockResolvedValue(EMPTY_HIDDEN);
});

afterEach(() => {
  cleanup();
});

describe('CommentsPage', () => {
  it('加载配置与 feed，支持今日讨论/往期精选切换与空状态', async () => {
    vi.mocked(fetchCommentsFeed).mockResolvedValue(
      makeFeed({
        todayPosts: [makePost({ id: 'p-today', title: '今天的 Cache 问题' })],
        curated: [
          makePost({
            id: 'p-curated',
            title: '昨天的精选问题',
            status: 'curated',
            curatedDay: '2026-12-24',
            curatedUntilDay: '2026-12-27',
          }),
        ],
      }),
    );
    const user = userEvent.setup();
    render(<CommentsPage />);

    expect(screen.getByText('正在加载评论区…')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: '今天的 Cache 问题' })).toBeTruthy();
    expect(fetchCommentsConfig).toHaveBeenCalledTimes(1);
    expect(runCommentsMaintenance).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('昨天的精选问题')).toBeNull();

    await user.click(screen.getByRole('tab', { name: /往期精选/ }));
    expect(await screen.findByRole('heading', { name: '昨天的精选问题' })).toBeTruthy();
    expect(screen.getByText(/精选保留至 2026-12-27/)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /今日讨论/ }));
    expect(await screen.findByRole('heading', { name: '今天的 Cache 问题' })).toBeTruthy();
  });

  it('有当日缓存时立即展示旧内容并后台刷新，刷新失败保留缓存', async () => {
    vi.mocked(getCachedCommentsFeed).mockReturnValue(
      makeFeed({ todayPosts: [makePost({ id: 'p-cached', title: '缓存中的帖子' })] }),
    );
    let rejectFeed: (reason: unknown) => void = () => {};
    vi.mocked(fetchCommentsFeed).mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFeed = reject;
      }),
    );
    render(<CommentsPage />);

    expect(screen.queryByText('正在加载评论区…')).toBeNull();
    expect(screen.getByRole('heading', { name: '缓存中的帖子' })).toBeTruthy();
    expect(runCommentsMaintenance).toHaveBeenCalledTimes(1);

    rejectFeed(new CommentsApiError('network', 0));
    expect(await screen.findByText('网络连接失败，请稍后重试。')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '缓存中的帖子' })).toBeTruthy();
  });

  it('配置接口失败时不阻塞 feed 展示', async () => {
    vi.mocked(fetchCommentsConfig).mockRejectedValueOnce(new CommentsApiError('network', 0));
    render(<CommentsPage />);
    expect(await screen.findByRole('heading', { name: '发布新帖' })).toBeTruthy();
  });

  it('点赞乐观更新且失败回滚，不额外触发维护与 feed 刷新', async () => {
    vi.mocked(fetchCommentsFeed).mockResolvedValue(
      makeFeed({ todayPosts: [makePost({ id: 'p-like', title: '可点赞帖子', likes: 1 })] }),
    );
    let resolveLike: () => void = () => {};
    vi.mocked(setCommentLike).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        resolveLike = resolve;
      }),
    );
    const user = userEvent.setup();
    render(<CommentsPage />);
    await screen.findByRole('heading', { name: '可点赞帖子' });
    const feedCalls = vi.mocked(fetchCommentsFeed).mock.calls.length;
    const maintenanceCalls = vi.mocked(runCommentsMaintenance).mock.calls.length;

    await user.click(screen.getByRole('button', { name: '点赞' }));
    const likedButton = await screen.findByRole('button', { name: '取消点赞' });
    expect(likedButton.textContent).toContain('已赞 2');
    expect(likedButton.getAttribute('aria-busy')).toBe('true');
    resolveLike();
    await waitFor(() => expect(screen.getByRole('button', { name: '取消点赞' }).getAttribute('aria-busy')).toBe('false'));
    expect(fetchCommentsFeed).toHaveBeenCalledTimes(feedCalls);
    expect(runCommentsMaintenance).toHaveBeenCalledTimes(maintenanceCalls);

    vi.mocked(setCommentLike).mockRejectedValueOnce(new CommentsApiError('rate_limited', 429));
    await user.click(screen.getByRole('button', { name: '取消点赞' }));
    expect(await screen.findByText('操作过于频繁，请稍后再试。')).toBeTruthy();
    const revertedButton = screen.getByRole('button', { name: '取消点赞' });
    expect(revertedButton.textContent).toContain('已赞 2');
  });

  it('回复发布后立即追加到帖子并关闭输入框', async () => {
    vi.mocked(fetchCommentsFeed).mockResolvedValue(
      makeFeed({ todayPosts: [makePost({ id: 'p-reply', title: '可回复帖子' })] }),
    );
    const user = userEvent.setup();
    render(<CommentsPage />);
    await screen.findByRole('heading', { name: '可回复帖子' });
    const feedCalls = vi.mocked(fetchCommentsFeed).mock.calls.length;

    await user.click(screen.getByRole('button', { name: /回复/ }));
    await user.type(screen.getByLabelText('回复帖子'), '刚写的回复内容');
    await user.click(screen.getByRole('button', { name: '发送回复' }));

    expect(await screen.findByText('回复已发布。')).toBeTruthy();
    expect(screen.getByText('刚写的回复内容')).toBeTruthy();
    expect(screen.getByText('我的回复')).toBeTruthy();
    expect(screen.queryByLabelText('回复帖子')).toBeNull();
    expect(fetchCommentsFeed).toHaveBeenCalledTimes(feedCalls);
  });

  it('发布前规则预检拦截违规内容，合规内容发布后刷新额度', async () => {
    vi.mocked(fetchCommentsFeed)
      .mockResolvedValueOnce(makeFeed())
      .mockResolvedValue(
        makeFeed({
          quota: { deviceReady: true, canPostToday: false, postsToday: 1, maxPostsPerDay: 1 },
          todayPosts: [makePost({ id: 'post-new', title: '第二章 Cache 题目', isMine: true })],
        }),
      );
    const user = userEvent.setup();
    render(<CommentsPage />);
    await screen.findByRole('heading', { name: '发布新帖' });

    const titleInput = screen.getByLabelText('标题');
    const bodyInput = screen.getByLabelText('正文');
    const submit = screen.getByRole('button', { name: '发布帖子' }) as HTMLButtonElement;

    await user.type(titleInput, '低价代考联系我');
    await user.type(bodyInput, '加微信 abc12345 保证通过');
    expect(await screen.findByText('内容未通过规则预检')).toBeTruthy();
    expect(screen.getByText('广告/代考引流')).toBeTruthy();
    expect(submit.disabled).toBe(true);
    expect(createCommentPost).not.toHaveBeenCalled();

    await user.clear(titleInput);
    await user.clear(bodyInput);
    await user.type(titleInput, '第二章 Cache 题目');
    await user.type(bodyInput, '直接映射 tag 位数怎么算？');
    await waitFor(() => expect(submit.disabled).toBe(false));
    await user.click(submit);

    await waitFor(() =>
      expect(createCommentPost).toHaveBeenCalledWith({
        tag: 'question',
        title: '第二章 Cache 题目',
        body: '直接映射 tag 位数怎么算？',
        imageIds: [],
      }),
    );
    expect(await screen.findByText('帖子发布成功。')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: '今日已发布 1 条帖子' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: '第二章 Cache 题目' })).toBeTruthy();
  });

  it('管理员验证密钥失败后重试成功，可查看并恢复隐藏帖子', async () => {
    const hidden: AdminHiddenData = {
      ok: true,
      hiddenPosts: [
        {
          id: 'post-hidden',
          tag: 'question',
          tagLabel: '题目讨论',
          title: '被举报隐藏的帖子',
          body: '这是一条被隐藏的内容',
          createdAt: '2026-12-25T02:00:00.000Z',
          createdDay: '2026-12-25',
          curatedDay: null,
          curatedUntilDay: null,
          reportCount: 3,
        },
      ],
      hiddenReplies: [],
    };
    vi.mocked(fetchAdminHidden)
      .mockRejectedValueOnce(new CommentsApiError('admin_required', 401))
      .mockResolvedValueOnce(hidden)
      .mockResolvedValueOnce(EMPTY_HIDDEN);

    const user = userEvent.setup();
    render(<CommentsPage />);
    await screen.findByRole('heading', { name: '发布新帖' });

    await user.click(screen.getByRole('button', { name: '管理员入口' }));
    const keyInput = screen.getByLabelText('管理密钥');
    await user.type(keyInput, 'wrong-key');
    await user.click(screen.getByRole('button', { name: '进入管理模式' }));
    expect(await screen.findByText('管理密钥不正确。')).toBeTruthy();
    expect(fetchAdminHidden).toHaveBeenLastCalledWith('wrong-key');

    await user.clear(keyInput);
    await user.type(keyInput, 'dev-admin-key');
    await user.click(screen.getByRole('button', { name: '进入管理模式' }));
    expect(await screen.findByText('管理模式')).toBeTruthy();
    expect(await screen.findByText('被举报隐藏的帖子')).toBeTruthy();
    expect(screen.getByText('3 次举报')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '恢复' }));
    await waitFor(() => expect(adminRestoreCommentPost).toHaveBeenCalledWith('post-hidden', 'dev-admin-key'));
    expect(await screen.findByText('内容已恢复并重新公开展示。')).toBeTruthy();
    expect(await screen.findByText('暂无隐藏帖子。')).toBeTruthy();
  });
});

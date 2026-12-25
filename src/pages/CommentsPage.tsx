import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, MessageSquareText, RefreshCw, X } from 'lucide-react';
import { CommentAdminPanel } from '../components/CommentAdminPanel';
import { CommentComposer } from '../components/CommentComposer';
import { CommentPostCard } from '../components/CommentPostCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  CommentsApiError,
  adminDeleteCommentPost,
  adminDeleteCommentReply,
  adminRestoreCommentPost,
  adminRestoreCommentReply,
  commentsErrorMessage,
  createCommentReply,
  fetchAdminHidden,
  fetchCommentsConfig,
  fetchCommentsFeed,
  getCachedCommentsAdminEnabled,
  getCachedCommentsFeed,
  getCommentsConfig,
  reportCommentTarget,
  runCommentsMaintenance,
  setCommentLike,
  updateCachedCommentsFeed,
  type AdminHiddenData,
  type CommentPost,
  type CommentsFeed,
} from '../lib/commentsApi';
import { cleanText } from '../core/commentsRules';
import { cn } from '../lib/cn';
import { SECONDARY_BTN } from '../lib/ui';

interface Notice {
  kind: 'success' | 'error';
  text: string;
}

interface PendingTarget {
  targetType: 'post' | 'reply';
  targetId: string;
  label: string;
}

function patchPostInFeed(
  current: CommentsFeed,
  postId: string,
  update: (post: CommentPost) => CommentPost,
): CommentsFeed {
  const patch = (posts: CommentPost[]) => posts.map((post) => (post.id === postId ? update(post) : post));
  return { ...current, todayPosts: patch(current.todayPosts), curated: patch(current.curated) };
}

function FeedEmpty({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line bg-surface px-6 py-12 text-center shadow-card">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
        <MessageSquareText size={20} />
      </span>
      <p className="mt-3 text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-[360px] text-xs leading-relaxed text-ink-secondary">{description}</p>
    </div>
  );
}

export default function CommentsPage() {
  const [configured] = useState(() => getCommentsConfig() !== null);
  const [cachedFeed] = useState(() => (configured ? getCachedCommentsFeed() : null));
  const [loading, setLoading] = useState(() => configured && cachedFeed === null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feed, setFeed] = useState<CommentsFeed | null>(cachedFeed);
  const [tab, setTab] = useState<'today' | 'curated'>('today');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [pendingReport, setPendingReport] = useState<PendingTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingTarget | null>(null);
  const [adminEnabled, setAdminEnabled] = useState(() => getCachedCommentsAdminEnabled() === true);
  const [adminMode, setAdminMode] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [hiddenData, setHiddenData] = useState<AdminHiddenData | null>(null);

  const loadFeed = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      if (!configured) {
        setLoading(false);
        return;
      }
      const hasCache = getCachedCommentsFeed() !== null;
      if (mode === 'initial') {
        if (hasCache) setRefreshing(true);
        else setLoading(true);
      }
      if (mode === 'refresh') setRefreshing(true);
      try {
        if (mode === 'initial') {
          await Promise.all([
            runCommentsMaintenance(),
            fetchCommentsConfig().then(
              (config) => setAdminEnabled(config.adminEnabled),
              () => undefined,
            ),
          ]);
        } else if (mode === 'refresh') {
          await runCommentsMaintenance();
        }
        const data = await fetchCommentsFeed();
        setFeed(data);
        setLoadError(null);
      } catch (error) {
        const message = commentsErrorMessage(error);
        if (mode === 'initial' && !hasCache) setLoadError(message);
        else setNotice({ kind: 'error', text: message });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [configured],
  );

  useEffect(() => {
    void loadFeed('initial');
  }, [loadFeed]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxUrl]);

  function exitAdminMode() {
    setAdminMode(false);
    setAdminKey('');
    setHiddenData(null);
  }

  function handleAdminError(error: unknown) {
    if (error instanceof CommentsApiError && (error.code === 'admin_required' || error.code === 'admin_not_configured')) {
      exitAdminMode();
    }
    setNotice({ kind: 'error', text: commentsErrorMessage(error) });
  }

  const handleAdminEnter = useCallback(async (key: string): Promise<boolean> => {
    try {
      const data = await fetchAdminHidden(key);
      setAdminKey(key);
      setAdminMode(true);
      setHiddenData(data);
      setNotice({ kind: 'success', text: '已进入管理模式。' });
      return true;
    } catch (error) {
      setNotice({ kind: 'error', text: commentsErrorMessage(error) });
      return false;
    }
  }, []);

  async function handleAdminRefresh() {
    if (!adminKey) return;
    try {
      const data = await fetchAdminHidden(adminKey);
      setHiddenData(data);
      setNotice({ kind: 'success', text: '隐藏内容已刷新。' });
    } catch (error) {
      handleAdminError(error);
    }
  }

  async function handleAdminRestore(targetType: 'post' | 'reply', targetId: string) {
    if (!adminKey) return;
    try {
      if (targetType === 'post') await adminRestoreCommentPost(targetId, adminKey);
      else await adminRestoreCommentReply(targetId, adminKey);
      setNotice({ kind: 'success', text: '内容已恢复并重新公开展示。' });
      const data = await fetchAdminHidden(adminKey);
      setHiddenData(data);
      await loadFeed('silent');
    } catch (error) {
      handleAdminError(error);
    }
  }

  async function handlePosted() {
    setTab('today');
    setNotice({ kind: 'success', text: '帖子发布成功。' });
    await loadFeed('silent');
  }

  function patchPost(postId: string, update: (post: CommentPost) => CommentPost) {
    setFeed((current) => (current ? patchPostInFeed(current, postId, update) : current));
    updateCachedCommentsFeed((current) => patchPostInFeed(current, postId, update));
  }

  async function handleLike(post: CommentPost) {
    const liking = !post.likedByMe;
    patchPost(post.id, (item) => ({
      ...item,
      likedByMe: liking,
      likes: Math.max(0, item.likes + (liking ? 1 : -1)),
    }));
    try {
      await setCommentLike(post.id, liking ? 'like' : 'unlike');
    } catch (error) {
      patchPost(post.id, (item) => ({ ...item, likedByMe: post.likedByMe, likes: post.likes }));
      throw error;
    }
  }

  async function handleReply(postId: string, body: string): Promise<boolean> {
    try {
      const result = await createCommentReply(postId, body);
      const reply = {
        id: result.replyId,
        postId,
        body: cleanText(body),
        createdAt: new Date().toISOString(),
        createdDay: feed?.today ?? '',
        isMine: true,
        reportedByMe: false,
      };
      patchPost(postId, (post) => ({ ...post, repliesCount: post.repliesCount + 1, replies: [...post.replies, reply] }));
      setNotice({ kind: 'success', text: '回复已发布。' });
      return true;
    } catch (error) {
      setNotice({ kind: 'error', text: commentsErrorMessage(error) });
      return false;
    }
  }

  async function handleReportConfirm() {
    const target = pendingReport;
    setPendingReport(null);
    if (!target) return;
    try {
      const result = await reportCommentTarget(target.targetType, target.targetId);
      setNotice({
        kind: 'success',
        text: result.hidden ? '举报已提交，该内容已被自动隐藏。' : '举报已提交，感谢反馈。',
      });
      await loadFeed('silent');
      if (adminMode && adminKey) {
        const data = await fetchAdminHidden(adminKey);
        setHiddenData(data);
      }
    } catch (error) {
      setNotice({ kind: 'error', text: commentsErrorMessage(error) });
    }
  }

  async function handleAdminDeleteConfirm() {
    const target = pendingDelete;
    setPendingDelete(null);
    if (!target || !adminKey) return;
    try {
      if (target.targetType === 'post') await adminDeleteCommentPost(target.targetId, adminKey);
      else await adminDeleteCommentReply(target.targetId, adminKey);
      setNotice({ kind: 'success', text: '内容已删除。' });
      const data = await fetchAdminHidden(adminKey);
      setHiddenData(data);
      await loadFeed('silent');
    } catch (error) {
      handleAdminError(error);
    }
  }

  function handleReport(targetType: 'post' | 'reply', targetId: string, label: string) {
    setPendingReport({ targetType, targetId, label });
  }

  function handleAdminDelete(targetType: 'post' | 'reply', targetId: string, label: string) {
    setPendingDelete({ targetType, targetId, label });
  }

  const todayPosts = feed?.todayPosts ?? [];
  const curatedPosts = feed?.curated ?? [];
  const activePosts = tab === 'today' ? todayPosts : curatedPosts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">评论区</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            匿名分享 Bug、讨论题目与提建议；每天 00:00 清理，赞与回复前 3 名保留 3 天。
          </p>
        </div>
        {configured && !loading && !loadError ? (
          <button type="button" onClick={() => void loadFeed('refresh')} disabled={refreshing} className={SECONDARY_BTN}>
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? '刷新中…' : '刷新'}
          </button>
        ) : null}
      </div>

      {notice ? (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2 rounded-card border px-4 py-3 text-sm leading-relaxed shadow-card',
            notice.kind === 'success'
              ? 'border-success/20 bg-success-soft text-success'
              : 'border-danger/20 bg-danger-soft text-danger',
          )}
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{notice.text}</span>
        </div>
      ) : null}

      {!configured ? (
        <section className="rounded-card border border-line bg-surface p-5 text-center shadow-card sm:p-8">
          <h2 className="text-base font-semibold text-ink">评论区暂未开放</h2>
          <p className="mt-2 text-sm text-ink-secondary">请稍后再试。</p>
        </section>
      ) : loading ? (
        <div className="flex min-h-[260px] items-center justify-center gap-2 rounded-card border border-line bg-surface text-sm text-ink-secondary shadow-card">
          <Loader2 size={18} className="animate-spin text-primary" />
          正在加载评论区…
        </div>
      ) : loadError || !feed ? (
        <section className="rounded-card border border-danger/20 bg-danger-soft p-4 shadow-card sm:p-6">
          <h2 className="text-base font-semibold text-danger">评论区加载失败</h2>
          <p className="mt-2 text-sm leading-relaxed text-danger">{loadError ?? '评论服务暂时不可用。'}</p>
          <button type="button" onClick={() => void loadFeed('initial')} className={cn(SECONDARY_BTN, 'mt-4')}>
            重新加载
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
          <div className="min-w-0 space-y-5">
            <CommentComposer limits={feed.limits} quota={feed.quota} tags={feed.tags} onPosted={handlePosted} />

            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-btn border border-line bg-surface p-1 shadow-card" role="tablist" aria-label="帖子分类">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'today'}
                    onClick={() => setTab('today')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-btn px-3.5 text-sm transition-colors',
                      tab === 'today' ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink',
                    )}
                  >
                    今日讨论
                    <span className={cn('rounded-full px-1.5 text-[11px]', tab === 'today' ? 'bg-white/20' : 'bg-bg')}>
                      {todayPosts.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'curated'}
                    onClick={() => setTab('curated')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-btn px-3.5 text-sm transition-colors',
                      tab === 'curated' ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink',
                    )}
                  >
                    往期精选
                    <span className={cn('rounded-full px-1.5 text-[11px]', tab === 'curated' ? 'bg-white/20' : 'bg-bg')}>
                      {curatedPosts.length}
                    </span>
                  </button>
                </div>
                <span className="text-xs text-ink-secondary">今天（北京时间）：{feed.today}</span>
              </div>

              {tab === 'curated' ? (
                <p className="mb-3 text-xs leading-relaxed text-ink-secondary">
                  每日 00:00 从前一日帖子中按「点赞 + 回复」选出前 3 名保留 3 天；保留期间仍可继续点赞和回复。
                </p>
              ) : null}

              {activePosts.length ? (
                <div className="space-y-4" role="tabpanel">
                  {activePosts.map((post) => (
                    <CommentPostCard
                      key={post.id}
                      post={post}
                      limits={feed.limits}
                      isCurated={tab === 'curated'}
                      adminMode={adminMode}
                      onLike={handleLike}
                      onReply={handleReply}
                      onReport={handleReport}
                      onImageClick={setLightboxUrl}
                      onAdminDelete={handleAdminDelete}
                    />
                  ))}
                </div>
              ) : (
                <div role="tabpanel">
                  <FeedEmpty
                    title={tab === 'today' ? '今天还没有帖子' : '还没有往期精选'}
                    description={
                      tab === 'today'
                        ? '来发第一条 Bug 反馈、题目讨论或建议吧；也可以先看看往期精选。'
                        : '每天 00:00 会从当日帖子中选出赞与回复最高的 3 条，保留 3 天。'
                    }
                  />
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-[84px]">
            <section className="rounded-card border border-line bg-surface p-5 shadow-card">
              <h2 className="text-base font-semibold text-ink">社区规则</h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-secondary">
                <li>· 匿名发布，无需登录；每个浏览器每天最多 1 条新帖，回复与点赞不占额度但有限频。</li>
                <li>· 每日 00:00（北京时间）清理前一日帖子，点赞 + 回复前 3 名保留 3 天，最多同时 9 条精选。</li>
                <li>· 内容先经规则审核再存服务端；广告、联系方式、隐私、辱骂、刷屏会被拒绝。</li>
                <li>· 图片仅支持 PNG/JPEG/WebP，单张 ≤1MB；客户端压缩去 EXIF，服务端二次校验并私有存储。</li>
                <li>· 3 个不同设备举报同一内容会自动隐藏，管理员可恢复或删除。</li>
              </ul>
            </section>

            <section className="rounded-card border border-line bg-surface p-5 shadow-card">
              <h2 className="text-base font-semibold text-ink">今日概览</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-btn bg-bg px-3 py-2.5">
                  <dt className="text-[11px] text-ink-secondary">今日讨论</dt>
                  <dd className="mt-0.5 text-xl font-semibold text-ink">{todayPosts.length}</dd>
                </div>
                <div className="rounded-btn bg-bg px-3 py-2.5">
                  <dt className="text-[11px] text-ink-secondary">往期精选</dt>
                  <dd className="mt-0.5 text-xl font-semibold text-ink">{curatedPosts.length}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
                每个浏览器每天可发 {feed.limits.postsPerDeviceDay} 条新帖；今日已发 {feed.quota.postsToday} 条，
                {feed.quota.canPostToday ? '还可发布 1 条。' : '明日 00:00 重置。'}
              </p>
            </section>

            <CommentAdminPanel
              adminEnabled={adminEnabled}
              adminMode={adminMode}
              hidden={hiddenData}
              onEnter={handleAdminEnter}
              onExit={exitAdminMode}
              onRefresh={handleAdminRefresh}
              onRestore={handleAdminRestore}
              onDelete={handleAdminDelete}
            />
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingReport)}
        title="确认举报"
        description={`确认举报${pendingReport?.label ?? '该内容'}？同一内容被 3 个不同设备举报后会自动隐藏，请勿滥用举报。`}
        confirmLabel="确认举报"
        onConfirm={() => void handleReportConfirm()}
        onCancel={() => setPendingReport(null)}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="删除内容"
        description={`确认删除${pendingDelete?.label ?? '该内容'}？删除后关联回复、点赞与图片会被一并清理且无法恢复。`}
        confirmLabel="删除"
        danger
        onConfirm={() => void handleAdminDeleteConfirm()}
        onCancel={() => setPendingDelete(null)}
      />

      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.78)] p-3 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            aria-label="关闭图片预览"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-3 top-3 rounded-full bg-surface/90 p-2 text-ink transition-opacity hover:opacity-80 sm:right-5 sm:top-5"
          >
            <X size={18} />
          </button>
          <img
            src={lightboxUrl}
            alt="帖子配图预览"
            crossOrigin="anonymous"
            className="max-h-[85vh] max-w-[94vw] rounded-card border border-white/20 object-contain shadow-card sm:max-w-[88vw]"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}

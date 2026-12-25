import { useState, type FormEvent } from 'react';
import { Loader2, Lock, LogOut, RefreshCw, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import type { AdminHiddenData } from '../lib/commentsApi';
import { cn } from '../lib/cn';

interface CommentAdminPanelProps {
  adminEnabled: boolean;
  adminMode: boolean;
  hidden: AdminHiddenData | null;
  onEnter: (key: string) => Promise<boolean>;
  onExit: () => void;
  onRefresh: () => Promise<void>;
  onRestore: (targetType: 'post' | 'reply', targetId: string) => Promise<void>;
  onDelete: (targetType: 'post' | 'reply', targetId: string, label: string) => void;
}

const MINI_BTN =
  'inline-flex h-7 items-center justify-center gap-1 rounded-btn px-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40';

export function CommentAdminPanel({
  adminEnabled,
  adminMode,
  hidden,
  onEnter,
  onExit,
  onRefresh,
  onRestore,
  onDelete,
}: CommentAdminPanelProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyTarget, setBusyTarget] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = keyInput.trim();
    if (!key) {
      setError('请输入管理密钥');
      return;
    }
    setError(null);
    setEntering(true);
    try {
      const ok = await onEnter(key);
      if (ok) {
        setKeyInput('');
        setFormOpen(false);
      } else {
        setError('管理密钥不正确，或管理功能暂不可用');
      }
    } finally {
      setEntering(false);
    }
  }

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRestore(targetType: 'post' | 'reply', targetId: string) {
    if (busyTarget) return;
    setBusyTarget(targetId);
    try {
      await onRestore(targetType, targetId);
    } finally {
      setBusyTarget(null);
    }
  }

  return (
    <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck size={17} className="text-primary" />
          <h2 className="text-base font-semibold text-ink">站点管理</h2>
        </div>
        {adminMode ? (
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-medium text-primary">管理模式</span>
        ) : null}
      </div>

      {!adminEnabled ? (
        <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
          管理功能尚未开启：需要在 Supabase Edge Function Secrets 中配置管理员密钥后重新部署。
        </p>
      ) : !adminMode ? (
        <>
          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
            管理员可删除帖子/回复、查看隐藏内容并恢复；密钥仅用于当前页面会话，不会保存在本地。
          </p>
          {formOpen ? (
            <form className="mt-3 space-y-2" onSubmit={handleSubmit}>
              <label htmlFor="comments-admin-key" className="sr-only">
                管理密钥
              </label>
              <input
                id="comments-admin-key"
                type="password"
                value={keyInput}
                onChange={(event) => setKeyInput(event.target.value)}
                placeholder="输入管理密钥"
                autoComplete="off"
                className="h-10 w-full rounded-btn border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:outline-none sm:h-9"
                disabled={entering}
              />
              {error ? <p className="text-xs text-danger">{error}</p> : null}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={entering}
                  className="inline-flex h-8 items-center gap-1.5 rounded-btn bg-primary px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  {entering ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                  {entering ? '验证中…' : '进入管理模式'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setError(null);
                    setKeyInput('');
                  }}
                  disabled={entering}
                  className="inline-flex h-8 items-center rounded-btn border border-line px-3 text-xs text-ink-secondary transition-colors hover:text-ink disabled:opacity-40"
                >
                  取消
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-btn border border-line px-3 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary"
            >
              <Lock size={14} />
              管理员入口
            </button>
          )}
        </>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className={cn(MINI_BTN, 'border border-line text-ink-secondary hover:border-primary hover:text-primary')}
            >
              <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
              刷新
            </button>
            <button
              type="button"
              onClick={onExit}
              className={cn(MINI_BTN, 'border border-line text-ink-secondary hover:border-danger hover:text-danger')}
            >
              <LogOut size={12} />
              退出管理
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
            帖子与回复卡片上会出现「删除」按钮；以下为被举报自动隐藏的内容，可恢复或删除。
          </p>

          <div className="mt-3 space-y-3">
            <div>
              <h3 className="text-xs font-medium text-ink">隐藏帖子（{hidden?.hiddenPosts.length ?? 0}）</h3>
              {hidden?.hiddenPosts.length ? (
                <ul className="mt-2 space-y-2">
                  {hidden.hiddenPosts.map((post) => (
                    <li key={post.id} className="rounded-btn border border-line bg-bg p-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                        <span className="font-medium text-ink">{post.title}</span>
                        <span className="shrink-0">{post.reportCount} 次举报</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">{post.body}</p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleRestore('post', post.id)}
                          disabled={busyTarget === post.id}
                          className={cn(MINI_BTN, 'border border-line bg-surface text-ink hover:border-primary hover:text-primary')}
                        >
                          {busyTarget === post.id ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                          恢复
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete('post', post.id, `帖子「${post.title}」`)}
                          className={cn(MINI_BTN, 'border border-danger/30 bg-surface text-danger hover:bg-danger-soft')}
                        >
                          <Trash2 size={12} />
                          删除
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-xs text-ink-secondary">暂无隐藏帖子。</p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-medium text-ink">隐藏回复（{hidden?.hiddenReplies.length ?? 0}）</h3>
              {hidden?.hiddenReplies.length ? (
                <ul className="mt-2 space-y-2">
                  {hidden.hiddenReplies.map((reply) => (
                    <li key={reply.id} className="rounded-btn border border-line bg-bg p-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                        <span className="font-medium text-ink">回复</span>
                        <span className="shrink-0">{reply.reportCount} 次举报</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">{reply.body}</p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleRestore('reply', reply.id)}
                          disabled={busyTarget === reply.id}
                          className={cn(MINI_BTN, 'border border-line bg-surface text-ink hover:border-primary hover:text-primary')}
                        >
                          {busyTarget === reply.id ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                          恢复
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete('reply', reply.id, '这条回复')}
                          className={cn(MINI_BTN, 'border border-danger/30 bg-surface text-danger hover:bg-danger-soft')}
                        >
                          <Trash2 size={12} />
                          删除
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-xs text-ink-secondary">暂无隐藏回复。</p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

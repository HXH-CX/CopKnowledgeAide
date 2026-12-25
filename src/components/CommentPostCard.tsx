import { useMemo, useState, type FormEvent } from 'react';
import { Flag, Heart, Loader2, MessageCircle, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { cleanText, countChars, moderateContent, validateText } from '../core/commentsRules';
import type { CommentLimits, CommentPost, CommentReply } from '../lib/commentsApi';
import { commentsErrorMessage, getCommentImageUrl } from '../lib/commentsApi';
import { cn } from '../lib/cn';

interface CommentPostCardProps {
  post: CommentPost;
  limits: CommentLimits;
  isCurated: boolean;
  adminMode: boolean;
  onLike: (post: CommentPost) => Promise<void>;
  onReply: (postId: string, body: string) => Promise<boolean>;
  onReport: (targetType: 'post' | 'reply', targetId: string, label: string) => void;
  onImageClick: (url: string) => void;
  onAdminDelete: (targetType: 'post' | 'reply', targetId: string, label: string) => void;
}

const TAG_STYLES: Record<string, string> = {
  bug: 'bg-danger-soft text-danger',
  question: 'bg-primary-soft text-primary',
  suggestion: 'bg-warning-soft text-warning',
};

const SMALL_BTN =
  'inline-flex h-8 items-center justify-center gap-1 rounded-btn px-2.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50';

function formatBeijingDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const date = new Date(ms + 8 * 60 * 60 * 1000);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hour = String(date.getUTCHours()).padStart(2, '0');
  const minute = String(date.getUTCMinutes()).padStart(2, '0');
  return `${month}-${day} ${hour}:${minute}`;
}

function ReplyItem({
  reply,
  adminMode,
  onReport,
  onAdminDelete,
}: {
  reply: CommentReply;
  adminMode: boolean;
  onReport: CommentPostCardProps['onReport'];
  onAdminDelete: CommentPostCardProps['onAdminDelete'];
}) {
  return (
    <li className="rounded-btn bg-bg px-3 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-secondary">
          <span className="font-medium text-ink">匿名同学</span>
          {reply.isMine ? <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-medium text-primary">我的回复</span> : null}
          <span>{formatBeijingDateTime(reply.createdAt)}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {reply.reportedByMe ? (
            <span className="text-[11px] text-ink-secondary">已举报</span>
          ) : (
            <button
              type="button"
              onClick={() => onReport('reply', reply.id, '这条回复')}
              className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[11px] text-ink-secondary transition-colors hover:text-danger"
            >
              <Flag size={11} />
              举报
            </button>
          )}
          {adminMode ? (
            <button
              type="button"
              onClick={() => onAdminDelete('reply', reply.id, '这条回复')}
              className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[11px] text-danger transition-opacity hover:opacity-75"
            >
              <Trash2 size={11} />
              删除
            </button>
          ) : null}
        </div>
      </div>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{reply.body}</p>
    </li>
  );
}

export function CommentPostCard({
  post,
  limits,
  isCurated,
  adminMode,
  onLike,
  onReply,
  onReport,
  onImageClick,
  onAdminDelete,
}: CommentPostCardProps) {
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const replyLength = countChars(cleanText(replyText));
  const replyCheck = validateText(replyText, { min: limits.replyMin, max: limits.replyMax, multiline: true });
  const replyModeration = useMemo(() => moderateContent({ body: replyText }), [replyText]);
  const canSubmitReply = Boolean(replyCheck.ok && replyModeration.allowed && !replyBusy);

  async function handleLike() {
    if (likeBusy) return;
    setLikeError(null);
    setLikeBusy(true);
    try {
      await onLike(post);
    } catch (error) {
      setLikeError(commentsErrorMessage(error));
    } finally {
      setLikeBusy(false);
    }
  }

  async function handleReplySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmitReply) return;
    setReplyError(null);
    setReplyBusy(true);
    try {
      const ok = await onReply(post.id, replyText);
      if (ok) {
        setReplyText('');
        setReplyOpen(false);
      }
    } catch (error) {
      setReplyError(commentsErrorMessage(error));
    } finally {
      setReplyBusy(false);
    }
  }

  return (
    <article className="rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-medium', TAG_STYLES[post.tag] ?? 'bg-bg text-ink-secondary')}>
          {post.tagLabel}
        </span>
        {isCurated ? (
          <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-medium text-warning">往期精选</span>
        ) : null}
        {post.isMine ? (
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">我的帖子</span>
        ) : null}
        <span className="ml-auto text-xs text-ink-secondary">{formatBeijingDateTime(post.createdAt)}</span>
      </div>

      <h3 className="mt-3 text-base font-semibold leading-snug text-ink">{post.title}</h3>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{post.body}</p>

      {post.images.length ? (
        <div className={cn('mt-3 grid gap-2.5', post.images.length > 1 ? 'max-w-[440px] grid-cols-2' : 'max-w-[220px] grid-cols-1')}>
          {post.images.map((image, index) => {
            const url = getCommentImageUrl(image.id);
            return (
              <button
                key={image.id}
                type="button"
                aria-label={`查看配图 ${index + 1}`}
                onClick={() => onImageClick(url)}
                className="overflow-hidden rounded-btn border border-line bg-bg transition-shadow hover:shadow-card"
              >
                <img
                  src={url}
                  alt={`${post.title} 配图 ${index + 1}`}
                  crossOrigin="anonymous"
                  className="h-32 w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      ) : null}

      {isCurated ? (
        <p className="mt-3 text-xs text-ink-secondary">
          原帖 {post.createdDay} · 精选保留至 {post.curatedUntilDay}（北京时间）
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <button
          type="button"
          aria-pressed={post.likedByMe}
          aria-label={post.likedByMe ? '取消点赞' : '点赞'}
          onClick={() => void handleLike()}
          disabled={likeBusy}
          className={cn(
            SMALL_BTN,
            'border border-line hover:border-primary hover:text-primary',
            post.likedByMe ? 'border-primary bg-primary-soft text-primary' : 'text-ink-secondary',
          )}
        >
          {likeBusy ? <Loader2 size={14} className="animate-spin" /> : <Heart size={14} fill={post.likedByMe ? 'currentColor' : 'none'} />}
          {post.likedByMe ? '已赞' : '点赞'} {post.likes > 0 ? post.likes : ''}
        </button>
        <button
          type="button"
          aria-expanded={replyOpen}
          onClick={() => setReplyOpen((open) => !open)}
          className={cn(SMALL_BTN, 'border border-line text-ink-secondary hover:border-primary hover:text-primary')}
        >
          <MessageCircle size={14} />
          回复 {post.repliesCount > 0 ? post.repliesCount : ''}
        </button>
        {post.reportedByMe ? (
          <span className={cn(SMALL_BTN, 'text-ink-secondary')}>已举报</span>
        ) : (
          <button
            type="button"
            onClick={() => onReport('post', post.id, post.title)}
            className={cn(SMALL_BTN, 'text-ink-secondary hover:bg-danger-soft hover:text-danger')}
          >
            <Flag size={14} />
            举报
          </button>
        )}
        {adminMode ? (
          <button
            type="button"
            onClick={() => onAdminDelete('post', post.id, post.title)}
            className={cn(SMALL_BTN, 'ml-auto border border-danger/30 text-danger hover:bg-danger-soft')}
          >
            <Trash2 size={14} />
            删除帖子
          </button>
        ) : null}
      </div>
      {likeError ? <p className="mt-2 text-xs text-danger">{likeError}</p> : null}

      {post.replies.length ? (
        <ul className="mt-3 space-y-2">
          {post.replies.map((reply) => (
            <ReplyItem key={reply.id} reply={reply} adminMode={adminMode} onReport={onReport} onAdminDelete={onAdminDelete} />
          ))}
        </ul>
      ) : null}

      {replyOpen ? (
        <form className="mt-3 rounded-btn border border-line bg-bg p-3" onSubmit={handleReplySubmit}>
          <label htmlFor={`reply-${post.id}`} className="sr-only">
            回复帖子
          </label>
          <textarea
            id={`reply-${post.id}`}
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            rows={2}
            placeholder="写下你的回复（一级回复，最多 300 字）"
            className="w-full resize-y rounded-btn border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:outline-none"
            disabled={replyBusy}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              {replyText.trim() && !replyModeration.allowed ? (
                <p className="flex items-start gap-1.5 text-xs leading-relaxed text-danger">
                  <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                  <span>
                    未通过规则预检：{replyModeration.categories.map((category) => category.label).join('、')}。{replyModeration.suggestion}
                  </span>
                </p>
              ) : replyError ? (
                <p className="text-xs text-danger">{replyError}</p>
              ) : (
                <span className={cn('text-xs', replyLength > limits.replyMax ? 'text-danger' : 'text-ink-secondary')}>
                  {replyLength} / {limits.replyMax}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setReplyOpen(false);
                  setReplyError(null);
                }}
                className={cn(SMALL_BTN, 'border border-line bg-surface text-ink-secondary hover:text-ink')}
                disabled={replyBusy}
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!canSubmitReply}
                className={cn(SMALL_BTN, 'bg-primary text-white hover:opacity-90 disabled:opacity-40')}
              >
                {replyBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                {replyBusy ? '发送中…' : '发送回复'}
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </article>
  );
}

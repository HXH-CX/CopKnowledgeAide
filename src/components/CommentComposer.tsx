import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, ImagePlus, Loader2, Send, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { countChars, cleanText, moderateContent, validateText } from '../core/commentsRules';
import type { CommentLimits, CommentQuota, CommentTag } from '../lib/commentsApi';
import {
  commentsErrorMessage,
  createCommentPost,
  deletePendingCommentImage,
  uploadCommentImage,
} from '../lib/commentsApi';
import { prepareCommentImage, COMMENT_IMAGE_ACCEPT, type PreparedCommentImage } from '../lib/commentImage';
import { cn } from '../lib/cn';
import { PRIMARY_BTN } from '../lib/ui';

interface CommentComposerProps {
  limits: CommentLimits;
  quota: CommentQuota;
  tags: CommentTag[];
  onPosted: () => Promise<void>;
}

const INPUT_CLASS =
  'w-full rounded-btn border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-secondary/70 transition-colors focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-bg';

export function CommentComposer({ limits, quota, tags, onPosted }: CommentComposerProps) {
  const [tag, setTag] = useState<string>(tags[1]?.value ?? tags[0]?.value ?? 'question');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [images, setImages] = useState<PreparedCommentImage[]>([]);
  const [picking, setPicking] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const imagesRef = useRef<PreparedCommentImage[]>([]);
  imagesRef.current = images;

  useEffect(
    () => () => {
      for (const image of imagesRef.current) URL.revokeObjectURL(image.previewUrl);
    },
    [],
  );

  const titleText = cleanText(title, { multiline: false });
  const bodyText = cleanText(body);
  const titleLength = countChars(titleText);
  const bodyLength = countChars(bodyText);
  const titleCheck = validateText(title, { min: limits.titleMin, max: limits.titleMax, multiline: false });
  const bodyCheck = validateText(body, { min: limits.bodyMin, max: limits.bodyMax, multiline: true });
  const moderation = useMemo(() => moderateContent({ title: titleText, body: bodyText }), [titleText, bodyText]);
  const hasInput = titleLength > 0 || bodyLength > 0;
  const canSubmit = Boolean(titleCheck.ok && bodyCheck.ok && moderation.allowed && !submitting && !picking);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const selected = Array.from(input.files ?? []);
    input.value = '';
    if (!selected.length) return;
    setImageError(null);
    const remaining = limits.imagesPerPost - images.length;
    if (remaining <= 0) {
      setImageError(`最多上传 ${limits.imagesPerPost} 张图片`);
      return;
    }
    const files = selected.slice(0, remaining);
    if (selected.length > remaining) setImageError(`最多上传 ${limits.imagesPerPost} 张图片，已忽略多余文件`);
    setPicking(true);
    for (const file of files) {
      try {
        const prepared = await prepareCommentImage(file);
        setImages((current) => [...current, prepared]);
      } catch (error) {
        setImageError(error instanceof Error ? error.message : '图片处理失败');
      }
    }
    setPicking(false);
  }

  function removeImage(index: number) {
    setImages((current) => {
      const target = current[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitError(null);
    setSubmitting(true);
    const uploadedIds: string[] = [];
    try {
      for (const image of images) {
        const result = await uploadCommentImage(image.blob, image.mime);
        uploadedIds.push(result.image.id);
      }
      await createCommentPost({
        tag,
        title: titleCheck.text,
        body: bodyCheck.text,
        imageIds: uploadedIds,
      });
      for (const image of images) URL.revokeObjectURL(image.previewUrl);
      setTitle('');
      setBody('');
      setImages([]);
      setImageError(null);
      await onPosted();
    } catch (error) {
      for (const imageId of uploadedIds) {
        try {
          await deletePendingCommentImage(imageId);
        } catch {
          // 提交失败时尽力回收已上传的 pending 图片，过期后还会由维护任务清理
        }
      }
      setSubmitError(commentsErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (!quota.canPostToday) {
    return (
      <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink">今日已发布 1 条帖子</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
              每个浏览器每天可发布 {quota.maxPostsPerDay} 条新帖，明日 00:00（北京时间）重置；回复和点赞不占用发帖额度。
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">发布新帖</h2>
          <p className="mt-0.5 text-xs text-ink-secondary">匿名发布，无需登录；每个浏览器每天 1 条新帖。</p>
        </div>
        <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
          今日剩余 {Math.max(0, quota.maxPostsPerDay - quota.postsToday)} 条
        </span>
      </div>

      <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="帖子标签">
          {tags.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={tag === item.value}
              onClick={() => setTag(item.value)}
              className={cn(
                'rounded-full border px-3.5 py-2 text-xs font-medium transition-colors sm:py-1.5',
                tag === item.value
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-bg text-ink-secondary hover:border-primary hover:text-primary',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="comment-title" className="text-sm font-medium text-ink">
              标题
            </label>
            <span className={cn('text-xs', titleLength > limits.titleMax ? 'text-danger' : 'text-ink-secondary')}>
              {titleLength} / {limits.titleMax}
            </span>
          </div>
          <input
            id="comment-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="一句话概括：例如「Cache 直接映射的 tag 位数怎么数？」"
            className={cn(INPUT_CLASS, 'h-11')}
            disabled={submitting}
            autoComplete="off"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="comment-body" className="text-sm font-medium text-ink">
              正文
            </label>
            <span className={cn('text-xs', bodyLength > limits.bodyMax ? 'text-danger' : 'text-ink-secondary')}>
              {bodyLength} / {limits.bodyMax}
            </span>
          </div>
          <textarea
            id="comment-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={5}
            placeholder="描述 Bug 现象、题目出处与你的思路；请勿填写手机号、QQ/微信、邮箱或外部链接。"
            className={cn(INPUT_CLASS, 'resize-y py-2.5 leading-relaxed')}
            disabled={submitting}
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="comment-image-input"
              className={cn(
                'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-btn border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary sm:h-9',
                (submitting || picking || images.length >= limits.imagesPerPost) && 'pointer-events-none opacity-40',
              )}
            >
              {picking ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
              {picking ? '正在压缩图片…' : '添加图片'}
            </label>
            <input
              id="comment-image-input"
              type="file"
              accept={COMMENT_IMAGE_ACCEPT}
              multiple
              className="sr-only"
              onChange={handleFiles}
              disabled={submitting || picking || images.length >= limits.imagesPerPost}
            />
            <span className="text-xs text-ink-secondary">
              最多 {limits.imagesPerPost} 张，单张 ≤1MB；自动压缩为 WebP/JPEG 并去除 EXIF
            </span>
          </div>
          {imageError ? <p className="mt-2 text-xs text-danger">{imageError}</p> : null}
          {images.length ? (
            <div className="mt-3 grid max-w-full grid-cols-2 gap-2.5 sm:max-w-[420px] sm:gap-3">
              {images.map((image, index) => (
                <div key={`${image.previewUrl}-${index}`} className="relative overflow-hidden rounded-btn border border-line bg-bg">
                  <img src={image.previewUrl} alt={`待上传图片 ${index + 1}`} className="h-28 w-full object-cover" />
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] text-ink-secondary">
                    <span>
                      {image.width}×{image.height} · {(image.blob.size / 1024).toFixed(0)} KB
                    </span>
                    <span className="uppercase">{image.mime === 'image/webp' ? 'WebP' : 'JPEG'}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`移除图片 ${index + 1}`}
                    onClick={() => removeImage(index)}
                    disabled={submitting}
                    className="absolute right-1.5 top-1.5 rounded-full bg-[rgba(15,23,42,0.65)] p-1 text-white transition-opacity hover:opacity-80 disabled:opacity-40"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div aria-live="polite">
          {hasInput ? (
            moderation.allowed ? (
              <div className="flex items-start gap-2 rounded-btn border border-success/20 bg-success-soft px-3 py-2 text-xs leading-relaxed text-success">
                <ShieldCheck size={15} className="mt-0.5 shrink-0" />
                <span>规则预检通过。提交时服务端仍会再次审核，请勿发布隐私信息或违规内容。</span>
              </div>
            ) : (
              <div className="rounded-btn border border-danger/20 bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
                <div className="flex items-center gap-1.5 font-medium">
                  <ShieldAlert size={15} />
                  内容未通过规则预检
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {moderation.categories.map((category) => (
                    <span key={category.id} className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-danger">
                      {category.label}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5">{moderation.suggestion || '请修改内容后再发布。'}</p>
              </div>
            )
          ) : (
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              <ShieldCheck size={15} className="shrink-0 text-primary" />
              发布前会检测敏感词、广告引流、个人隐私、辱骂与刷屏内容。
            </div>
          )}
        </div>

        {submitError ? (
          <p role="alert" className="rounded-btn bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger">
            {submitError}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-3">
          <button type="submit" disabled={!canSubmit} className={PRIMARY_BTN}>
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            {submitting ? '发布中…' : '发布帖子'}
          </button>
        </div>
      </form>
    </section>
  );
}

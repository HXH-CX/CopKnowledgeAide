import { getCommentDeviceId } from './commentsDevice';
import { beijingDayKey, beijingWeekStart } from '../core/commentsRules';

export interface CommentsRuntimeConfig {
  apiUrl: string;
  anonKey: string;
}

export interface CommentLimits {
  titleMin: number;
  titleMax: number;
  bodyMin: number;
  bodyMax: number;
  replyMin: number;
  replyMax: number;
  imagesPerPost: number;
  imageBytes: number;
  imageMinSide: number;
  imageMaxSide: number;
  reportHideThreshold: number;
  topPostsPerDay: number;
  curatedKeepDays: number;
  maxCurated: number;
  postsPerDeviceDay: number;
}

export interface CommentTag {
  value: 'bug' | 'question' | 'suggestion';
  label: string;
}

export interface CommentImageRef {
  id: string;
  width: number;
  height: number;
}

export interface CommentReply {
  id: string;
  postId: string;
  body: string;
  createdAt: string;
  createdDay: string;
  isMine: boolean;
  reportedByMe: boolean;
}

export interface CommentPost {
  id: string;
  tag: 'bug' | 'question' | 'suggestion';
  tagLabel: string;
  title: string;
  body: string;
  createdAt: string;
  createdDay: string;
  status: 'active' | 'curated' | 'hidden';
  curatedDay: string | null;
  curatedUntilDay: string | null;
  likes: number;
  repliesCount: number;
  likedByMe: boolean;
  reportedByMe: boolean;
  isMine: boolean;
  images: CommentImageRef[];
  replies: CommentReply[];
}

export interface CommentQuota {
  deviceReady: boolean;
  canPostToday: boolean;
  postsToday: number;
  maxPostsPerDay: number;
}

export interface CommentsFeed {
  ok: true;
  today: string;
  serverNow: string;
  quota: CommentQuota;
  limits: CommentLimits;
  tags: CommentTag[];
  todayPosts: CommentPost[];
  curated: CommentPost[];
}

export interface CommentsConfigResponse {
  ok: true;
  adminEnabled: boolean;
  limits: CommentLimits;
  tags: CommentTag[];
}

export interface HiddenPost {
  id: string;
  tag: string;
  tagLabel: string;
  title: string;
  body: string;
  createdAt: string;
  createdDay: string;
  curatedDay: string | null;
  curatedUntilDay: string | null;
  reportCount: number;
}

export interface HiddenReply {
  id: string;
  postId: string;
  body: string;
  createdAt: string;
  createdDay: string;
  reportCount: number;
}

export interface AdminHiddenData {
  ok: true;
  hiddenPosts: HiddenPost[];
  hiddenReplies: HiddenReply[];
}

export interface CreatedPostResult {
  ok: true;
  postId: string;
  duplicate?: boolean;
}

export interface UploadedImageResult {
  ok: true;
  image: {
    id: string;
    mime: string;
    width: number;
    height: number;
    size: number;
  };
}

export interface ReportResult {
  ok: true;
  hidden: boolean;
  alreadyReported?: boolean;
}

export interface LeaderboardLimits {
  top: number;
  nicknameMin: number;
  nicknameMax: number;
  dailyCap: number;
  weeklyCap: number;
  reportsPerDeviceDay: number;
  maxStreakDays: number;
}

export interface LeaderboardEntry {
  rank: number | null;
  nickname: string;
  score: number;
  days: number;
  streakDays: number;
  updatedAt: string;
  isMe: boolean;
}

export interface LeaderboardData {
  ok: true;
  today: string;
  weekStart: string;
  weekEnd: string;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  limits: LeaderboardLimits;
  serverNow: string;
}

export interface LeaderboardReportResult {
  ok: true;
  weekStart: string;
  weekEnd: string;
  entry: LeaderboardEntry;
}

export type CommentErrorCategory = { id: string; label: string };

export class CommentsApiError extends Error {
  code: string;
  status: number;
  categories: CommentErrorCategory[];
  suggestion: string;

  constructor(code: string, status: number, options: { categories?: CommentErrorCategory[]; suggestion?: string } = {}) {
    super(code);
    this.name = 'CommentsApiError';
    this.code = code;
    this.status = status;
    this.categories = options.categories ?? [];
    this.suggestion = options.suggestion ?? '';
  }
}

export function getCommentsConfig(): CommentsRuntimeConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const apiUrl = (env.VITE_COMMENTS_API_URL ?? '').trim().replace(/\/+$/, '');
  const anonKey = (env.VITE_COMMENTS_ANON_KEY ?? '').trim();
  if (!apiUrl || !anonKey) return null;
  return { apiUrl, anonKey };
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: Record<string, unknown>;
  rawBody?: Blob | ArrayBuffer | Uint8Array;
  contentType?: string;
  adminKey?: string;
  timeoutMs?: number;
}

async function request<T extends { ok: boolean }>(path: string, options: RequestOptions = {}): Promise<T> {
  const config = getCommentsConfig();
  if (!config) throw new CommentsApiError('not_configured', 0);
  const headers = new Headers();
  headers.set('apikey', config.anonKey);
  headers.set('Authorization', `Bearer ${config.anonKey}`);
  headers.set('X-Device-Id', getCommentDeviceId());
  if (options.adminKey) headers.set('X-Admin-Key', options.adminKey);
  let body: BodyInit | undefined;
  if (options.rawBody !== undefined) {
    body = options.rawBody as BodyInit;
    if (options.contentType) headers.set('Content-Type', options.contentType);
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20000);
  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new CommentsApiError('timeout', 0);
    }
    throw new CommentsApiError('network', 0);
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  const payload = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  if (!response.ok) {
    const code = typeof payload.error === 'string' ? payload.error : 'service_unavailable';
    const categories = Array.isArray(payload.categories)
      ? payload.categories
          .filter((item): item is { id: string; label: string } => Boolean(item) && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string' && typeof (item as { label?: unknown }).label === 'string')
          .map((item) => ({ id: item.id, label: item.label }))
      : [];
    const suggestion = typeof payload.suggestion === 'string' ? payload.suggestion : '';
    throw new CommentsApiError(code, response.status, { categories, suggestion });
  }
  if (!data || typeof data !== 'object' || payload.ok !== true) {
    throw new CommentsApiError('invalid_response', response.status);
  }
  return data as T;
}

let cachedFeed: CommentsFeed | null = null;
let cachedAdminEnabled: boolean | null = null;

export function getCachedCommentsFeed(): CommentsFeed | null {
  if (!cachedFeed) return null;
  return cachedFeed.today === beijingDayKey() ? cachedFeed : null;
}

export function getCachedCommentsAdminEnabled(): boolean | null {
  return cachedAdminEnabled;
}

export function clearCommentsCache(): void {
  cachedFeed = null;
  cachedAdminEnabled = null;
}

export function updateCachedCommentsFeed(update: (feed: CommentsFeed) => CommentsFeed): void {
  if (!cachedFeed || cachedFeed.today !== beijingDayKey()) return;
  cachedFeed = update(cachedFeed);
}

let cachedLeaderboard: LeaderboardData | null = null;

export function getCachedLeaderboard(): LeaderboardData | null {
  if (!cachedLeaderboard) return null;
  return cachedLeaderboard.weekStart === beijingWeekStart(Date.now()) ? cachedLeaderboard : null;
}

export function clearLeaderboardCache(): void {
  cachedLeaderboard = null;
}

export function fetchCommentsConfig(): Promise<CommentsConfigResponse> {
  return request<CommentsConfigResponse>('/config').then((data) => {
    cachedAdminEnabled = data.adminEnabled;
    return data;
  });
}

export async function runCommentsMaintenance(): Promise<void> {
  await request<{ ok: true }>('/maintenance', { method: 'POST' });
}

export function fetchCommentsFeed(): Promise<CommentsFeed> {
  return request<CommentsFeed>('/feed').then((data) => {
    cachedFeed = data;
    return data;
  });
}

export function createCommentPost(input: {
  tag: string;
  title: string;
  body: string;
  imageIds: string[];
}): Promise<CreatedPostResult> {
  return request<CreatedPostResult>('/posts', { method: 'POST', body: input });
}

export async function setCommentLike(postId: string, action: 'like' | 'unlike'): Promise<void> {
  await request<{ ok: true }>(`/posts/${postId}/like`, { method: 'POST', body: { action } });
}

export interface CreatedReplyResult {
  ok: true;
  replyId: string;
}

export function createCommentReply(postId: string, body: string): Promise<CreatedReplyResult> {
  return request<CreatedReplyResult>(`/posts/${postId}/replies`, { method: 'POST', body: { body } });
}

export function reportCommentTarget(targetType: 'post' | 'reply', targetId: string): Promise<ReportResult> {
  return request<ReportResult>('/reports', { method: 'POST', body: { targetType, targetId } });
}

export function uploadCommentImage(blob: Blob, contentType: string): Promise<UploadedImageResult> {
  return request<UploadedImageResult>('/images', {
    method: 'POST',
    rawBody: blob,
    contentType,
    timeoutMs: 30000,
  });
}

export async function deletePendingCommentImage(imageId: string): Promise<void> {
  await request<{ ok: true }>(`/images/${imageId}`, { method: 'DELETE' });
}

export function fetchAdminHidden(adminKey: string): Promise<AdminHiddenData> {
  return request<AdminHiddenData>('/admin/hidden', { adminKey });
}

export async function adminDeleteCommentPost(postId: string, adminKey: string): Promise<void> {
  await request<{ ok: true }>(`/admin/posts/${postId}`, { method: 'DELETE', adminKey });
}

export async function adminDeleteCommentReply(replyId: string, adminKey: string): Promise<void> {
  await request<{ ok: true }>(`/admin/replies/${replyId}`, { method: 'DELETE', adminKey });
}

export async function adminRestoreCommentPost(postId: string, adminKey: string): Promise<void> {
  await request<{ ok: true }>(`/admin/posts/${postId}/restore`, { method: 'POST', adminKey });
}

export async function adminRestoreCommentReply(replyId: string, adminKey: string): Promise<void> {
  await request<{ ok: true }>(`/admin/replies/${replyId}/restore`, { method: 'POST', adminKey });
}

export function getCommentImageUrl(imageId: string): string {
  const config = getCommentsConfig();
  if (!config) return '';
  return `${config.apiUrl}/images/${encodeURIComponent(imageId)}`;
}

export function fetchLeaderboard(): Promise<LeaderboardData> {
  return request<LeaderboardData>('/leaderboard').then((data) => {
    cachedLeaderboard = data.weekStart === beijingWeekStart(Date.now()) ? data : null;
    return data;
  });
}

export function reportLeaderboard(input: {
  nickname: string;
  score: number;
  days: number;
  streakDays: number;
}): Promise<LeaderboardReportResult> {
  return request<LeaderboardReportResult>('/leaderboard/report', { method: 'POST', body: input }).then((data) => {
    if (cachedLeaderboard && cachedLeaderboard.weekStart === data.weekStart) {
      cachedLeaderboard = { ...cachedLeaderboard, me: { ...data.entry, rank: cachedLeaderboard.me?.rank ?? null, isMe: true } };
    }
    return data;
  });
}

export function deleteLeaderboardEntry(): Promise<{ ok: true; weekStart: string; removed: boolean }> {
  return request<{ ok: true; weekStart: string; removed: boolean }>('/leaderboard/me', { method: 'DELETE' }).then((data) => {
    if (cachedLeaderboard) {
      const entries = cachedLeaderboard.entries
        .filter((entry) => !entry.isMe)
        .map((entry, index) => ({ ...entry, rank: index + 1 }));
      cachedLeaderboard = { ...cachedLeaderboard, entries, me: null };
    }
    return data;
  });
}

export function updateCachedLeaderboardFromEntry(entry: LeaderboardEntry): void {
  if (!cachedLeaderboard) return;
  cachedLeaderboard = { ...cachedLeaderboard, me: entry };
}

export function leaderboardErrorMessage(error: unknown): string {
  if (!(error instanceof CommentsApiError)) return '操作失败，请稍后重试。';
  if (error.code === 'moderation_blocked') {
    return error.suggestion || '昵称未通过合规检测，请修改后重试。';
  }
  const messages: Record<string, string> = {
    not_configured: '排行榜服务尚未开放。',
    invalid_input: '昵称需为 2–12 个字符，且包含文字、字母或数字；成绩数据不合法。',
    device_required: '浏览器标识缺失，请刷新页面后重试。',
    rate_limited: '操作过于频繁，请稍后再试。',
    origin_not_allowed: '当前来源不允许访问排行榜服务。',
    timeout: '请求超时，请检查网络后重试。',
    network: '网络连接失败，请稍后重试。',
    service_unavailable: '排行榜服务暂时不可用，请稍后重试。',
    invalid_response: '排行榜服务返回了异常结果，请稍后重试。',
  };
  return messages[error.code] ?? '操作失败，请稍后重试。';
}

export function commentsErrorMessage(error: unknown): string {
  if (!(error instanceof CommentsApiError)) return '操作失败，请稍后重试。';
  if (error.code === 'moderation_blocked') {
    return error.suggestion || '内容未通过合规检测，请修改后再发布。';
  }
  const messages: Record<string, string> = {
    not_configured: '评论区尚未开放。',
    invalid_input: '内容格式或长度不符合要求，请检查后重试。',
    invalid_upload: '图片未通过安全校验：仅支持 PNG/JPEG/WebP，单张 ≤1MB、16–1600px，且不能包含 EXIF/动画或附加数据。',
    payload_too_large: '内容或图片体积过大，请缩小后重试。',
    device_required: '浏览器标识缺失，请刷新页面后重试。',
    moderation_blocked: '内容未通过合规检测，请修改后再发布。',
    daily_post_limit: '每个浏览器每天只能发布 1 条新帖，明日 00:00 重置。',
    rate_limited: '操作过于频繁，请稍后再试。',
    admin_required: '管理密钥不正确。',
    admin_not_configured: '管理员密钥尚未在服务端配置。',
    restore_expired: '该内容已超过保留期，无法恢复。',
    not_found: '内容不存在或已被清理。',
    origin_not_allowed: '当前来源不允许访问评论服务。',
    timeout: '请求超时，请检查网络后重试。',
    network: '网络连接失败，请稍后重试。',
    service_unavailable: '评论服务暂时不可用，请稍后重试。',
    invalid_response: '评论服务返回了异常结果，请稍后重试。',
  };
  return messages[error.code] ?? '操作失败，请稍后重试。';
}

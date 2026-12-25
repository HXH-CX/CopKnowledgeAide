export const RULES_VERSION: number;

export interface PostTag {
  value: 'bug' | 'question' | 'suggestion';
  label: string;
}

export const POST_TAGS: readonly PostTag[];
export const TAG_LABELS: Readonly<Record<'bug' | 'question' | 'suggestion', string>>;

export const LIMITS: Readonly<{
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
  imagesPerDeviceDay: number;
  imagesPerIpDay: number;
  postsPerDeviceDay: number;
  postsPerIpDay: number;
  repliesPerDeviceDay: number;
  repliesPerIpDay: number;
  likesPerDeviceDay: number;
  likesPerIpDay: number;
  reportsPerDeviceDay: number;
  ipRequestsPerMinute: number;
  ipRequestsPerHour: number;
  ipWritesPerMinute: number;
  ipWritesPerHour: number;
  reportHideThreshold: number;
  topPostsPerDay: number;
  curatedKeepDays: number;
  maxCurated: number;
  pendingImageTtlMs: number;
  feedPostsLimit: number;
  feedRepliesLimit: number;
  jsonBodyBytes: number;
  imageUploadBytes: number;
  deviceIdPattern: RegExp;
  leaderboardTop: number;
  leaderboardNicknameMin: number;
  leaderboardNicknameMax: number;
  leaderboardDailyCap: number;
  leaderboardWeeklyCap: number;
  leaderboardReportsPerDeviceDay: number;
  leaderboardKeepWeeks: number;
  leaderboardMaxStreakDays: number;
}>;

export const DEFAULT_ALLOWED_ORIGINS: readonly string[];

export interface ModerationCategory {
  id: string;
  label: string;
  severity: number;
}

export interface ModerationResult {
  allowed: boolean;
  score: number;
  categories: ModerationCategory[];
  suggestion: string;
  summary: {
    version: number;
    score: number;
    categories: string[];
  };
}

export interface TextValidationOk {
  ok: true;
  text: string;
  length: number;
}

export interface TextValidationFail {
  ok: false;
  code: string;
  text: string;
  length: number;
}

export interface ImageInspectionResult {
  ok: boolean;
  code?: string;
  reason?: string;
  mime?: 'image/png' | 'image/jpeg' | 'image/webp';
  ext?: 'png' | 'jpg' | 'webp';
  width?: number;
  height?: number;
  size?: number;
}

export function countChars(text: unknown): number;
export function cleanText(raw: unknown, options?: { multiline?: boolean }): string;
export function validateText(
  raw: unknown,
  options: { min: number; max: number; multiline?: boolean },
): TextValidationOk | TextValidationFail;
export function moderateContent(input?: { title?: string; body?: string; extra?: string }): ModerationResult;
export function beijingDayKey(input?: number | Date | string): string;
export function addDays(dayKey: string, days: number): string;
export function beijingWeekStart(input?: number | Date | string): string;
export function curatedUntilDay(dayKey: string): string;
export function isPubliclyVisible(post: Record<string, unknown> | null | undefined, today?: string): boolean;
export function selectTopPosts<T extends Record<string, unknown>>(
  posts: T[],
  scoreById: Map<string, number>,
  limit?: number,
): T[];
export function inspectImage(bytes: Uint8Array): ImageInspectionResult;

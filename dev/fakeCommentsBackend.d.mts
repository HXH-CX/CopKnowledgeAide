import type { CommentsStorage } from '../supabase/functions/comments-api/app.mjs';

export type FakeRow = Record<string, unknown>;

export interface FakeBackend {
  db: unknown;
  storage: CommentsStorage;
  state: {
    comment_posts: FakeRow[];
    comment_replies: FakeRow[];
    comment_likes: FakeRow[];
    comment_reports: FakeRow[];
    comment_images: FakeRow[];
    leaderboard_entries: FakeRow[];
    comment_rate_limits: FakeRow[];
  };
  objects: Map<string, { bytes: Uint8Array; contentType: string }>;
}

export function createFakeBackend(): FakeBackend;

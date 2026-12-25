export interface CommentsEnv {
  ADMIN_KEY?: string;
  ALLOWED_ORIGINS?: string;
}

export interface CommentsStorage {
  upload(objectPath: string, bytes: Uint8Array, contentType: string): Promise<void>;
  download(objectPath: string): Promise<Uint8Array>;
  remove(objectPaths: string[]): Promise<void>;
}

export interface CommentsAppOptions {
  db: unknown;
  storage: CommentsStorage;
  env?: CommentsEnv;
  now?: () => Date;
}

export class AppError extends Error {
  code: string;
  status: number;
  extra: Record<string, unknown>;
  constructor(code: string, status?: number, extra?: Record<string, unknown>);
}

export function createApp(options: CommentsAppOptions): (request: Request) => Promise<Response>;

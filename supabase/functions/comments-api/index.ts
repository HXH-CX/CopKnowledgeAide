import { createClient } from 'npm:@supabase/supabase-js@2';
import { createApp } from './app.mjs';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY') ?? '';
const adminKey = Deno.env.get('ADMIN_KEY') ?? '';
const allowedOrigins = Deno.env.get('ALLOWED_ORIGINS') ?? '';
const BUCKET = 'comment-images';

if (!supabaseUrl || !serviceKey) {
  throw new Error('comments_function_not_configured');
}

const client = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type StorageError = Error & { status?: number; statusCode?: string | number; code?: string };

const storage = {
  async upload(objectPath: string, bytes: Uint8Array, contentType: string) {
    const { error } = await client.storage.from(BUCKET).upload(objectPath, bytes, { contentType, upsert: false });
    if (error) throw error;
  },
  async download(objectPath: string): Promise<Uint8Array> {
    const { data, error } = await client.storage.from(BUCKET).download(objectPath);
    if (error || !data) {
      const failure = (error ?? new Error('missing')) as StorageError;
      const status = Number(failure.status ?? failure.statusCode);
      if (status === 404) {
        const missing = new Error('storage_object_not_found') as StorageError;
        missing.code = 'storage_object_not_found';
        throw missing;
      }
      throw error ?? new Error('storage_download_failed');
    }
    return new Uint8Array(await data.arrayBuffer());
  },
  async remove(objectPaths: string[]) {
    if (!objectPaths.length) return;
    const { error } = await client.storage.from(BUCKET).remove(objectPaths);
    if (error) throw error;
  },
};

const handle = createApp({
  db: client,
  storage,
  env: { ADMIN_KEY: adminKey, ALLOWED_ORIGINS: allowedOrigins },
});

Deno.serve((request: Request) => handle(request));

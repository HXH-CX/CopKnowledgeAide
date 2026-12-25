import http from 'node:http';
import { createApp } from '../supabase/functions/comments-api/app.mjs';
import { beijingDayKey, addDays } from '../supabase/functions/comments-api/rules.mjs';
import { createFakeBackend } from './fakeCommentsBackend.mjs';

const port = Number(process.env.COMMENTS_PORT || 8787);
const seed = process.argv.includes('--seed');
const backend = createFakeBackend();

if (seed) {
  const now = new Date();
  const today = beijingDayKey(now);
  const yesterday = addDays(today, -1);
  const curateUntil = addDays(yesterday, 3);
  const postId = '11111111-1111-4111-8111-111111111111';
  backend.state.comment_posts.push({
    id: postId,
    device_hash: 'seed-device-hash',
    ip_hash: 'seed-ip-hash',
    created_day: yesterday,
    created_at: new Date(now.getTime() - 20 * 60 * 60 * 1000).toISOString(),
    tag: 'question',
    title: 'Cache 直接映射的 tag 位数怎么数？',
    body: '32 位主存、32KB 数据区、64B 块大小，答案是 17 位，但我一开始算成 16。',
    status: 'curated',
    curated_day: yesterday,
    curated_until_day: curateUntil,
    report_count: 0,
    moderation: { version: 1, score: 0, categories: [] },
  });
  backend.state.comment_replies.push({
    id: '22222222-2222-4222-8222-222222222222',
    post_id: postId,
    device_hash: 'seed-reply-device',
    ip_hash: 'seed-ip-hash',
    created_day: yesterday,
    created_at: new Date(now.getTime() - 10 * 60 * 60 * 1000).toISOString(),
    body: '先算 offset=6 位、index=9 位，再用 32-9-6=17。',
    status: 'active',
    report_count: 0,
    moderation: { version: 1, score: 0, categories: [] },
  });
}

const handler = createApp({
  db: backend.db,
  storage: backend.storage,
  env: {
    ADMIN_KEY: process.env.ADMIN_KEY ?? 'dev-admin-key',
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS ?? '',
  },
});

const server = http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const method = req.method || 'GET';
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(key, value.join(', '));
      else if (typeof value === 'string') headers.set(key, value);
    }
    const request = new Request(`http://127.0.0.1:${port}${req.url || '/'}`, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
    });
    const response = await handler(request);
    const outHeaders = {};
    response.headers.forEach((value, key) => {
      outHeaders[key] = value;
    });
    res.writeHead(response.status, outHeaders);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('comments_local_server_error', error instanceof Error ? error.name : 'Error');
    res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'service_unavailable' }));
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`comments local backend: http://127.0.0.1:${port}`);
});

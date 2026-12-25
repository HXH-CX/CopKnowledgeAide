-- CopKnowledgeAide 匿名评论区（北京时间每日清理 + Top3 保留 3 天）
-- 所有业务访问只经 Supabase Edge Function（service_role）；对 anon/authenticated 全部拒绝。

create table if not exists public.comment_posts (
  id uuid primary key,
  device_hash text not null,
  ip_hash text not null,
  created_day text not null,
  created_at timestamptz not null,
  tag text not null check (tag in ('bug', 'question', 'suggestion')),
  title text not null,
  body text not null,
  status text not null default 'active' check (status in ('active', 'curated', 'hidden')),
  curated_day text,
  curated_until_day text,
  report_count integer not null default 0,
  moderation jsonb not null default '{}'::jsonb,
  unique (device_hash, created_day)
);

create index if not exists comment_posts_day_status_idx on public.comment_posts (created_day, status);
create index if not exists comment_posts_status_until_idx on public.comment_posts (status, curated_until_day);

create table if not exists public.comment_replies (
  id uuid primary key,
  post_id uuid not null references public.comment_posts (id) on delete cascade,
  device_hash text not null,
  ip_hash text not null,
  created_day text not null,
  created_at timestamptz not null,
  body text not null,
  status text not null default 'active' check (status in ('active', 'hidden')),
  report_count integer not null default 0,
  moderation jsonb not null default '{}'::jsonb
);

create index if not exists comment_replies_post_created_idx on public.comment_replies (post_id, created_at);
create index if not exists comment_replies_device_day_idx on public.comment_replies (device_hash, created_day);
create index if not exists comment_replies_ip_day_idx on public.comment_replies (ip_hash, created_day);

create table if not exists public.comment_likes (
  post_id uuid not null references public.comment_posts (id) on delete cascade,
  device_hash text not null,
  ip_hash text not null,
  created_day text not null,
  created_at timestamptz not null,
  primary key (post_id, device_hash)
);

create index if not exists comment_likes_post_idx on public.comment_likes (post_id);
create index if not exists comment_likes_device_day_idx on public.comment_likes (device_hash, created_day);
create index if not exists comment_likes_ip_day_idx on public.comment_likes (ip_hash, created_day);

create table if not exists public.comment_reports (
  target_type text not null check (target_type in ('post', 'reply')),
  target_id uuid not null,
  device_hash text not null,
  created_day text not null,
  created_at timestamptz not null,
  primary key (target_type, target_id, device_hash)
);

create index if not exists comment_reports_target_idx on public.comment_reports (target_type, target_id);
create index if not exists comment_reports_device_day_idx on public.comment_reports (device_hash, created_day);

create table if not exists public.comment_images (
  id uuid primary key,
  device_hash text not null,
  ip_hash text not null,
  post_id uuid references public.comment_posts (id) on delete cascade,
  object_path text not null unique,
  mime text not null,
  width integer not null,
  height integer not null,
  size_bytes integer not null,
  status text not null default 'pending' check (status in ('pending', 'attached')),
  created_day text not null,
  created_at timestamptz not null
);

create index if not exists comment_images_post_idx on public.comment_images (post_id);
create index if not exists comment_images_status_created_idx on public.comment_images (status, created_at);
create index if not exists comment_images_device_day_idx on public.comment_images (device_hash, created_day);
create index if not exists comment_images_ip_day_idx on public.comment_images (ip_hash, created_day);

create table if not exists public.comment_rate_limits (
  key text primary key,
  hit_count integer not null,
  expires_at timestamptz not null
);

create index if not exists comment_rate_limits_expires_idx on public.comment_rate_limits (expires_at);

alter table public.comment_posts enable row level security;
alter table public.comment_replies enable row level security;
alter table public.comment_likes enable row level security;
alter table public.comment_reports enable row level security;
alter table public.comment_images enable row level security;
alter table public.comment_rate_limits enable row level security;

revoke all on table public.comment_posts from anon, authenticated;
revoke all on table public.comment_replies from anon, authenticated;
revoke all on table public.comment_likes from anon, authenticated;
revoke all on table public.comment_reports from anon, authenticated;
revoke all on table public.comment_images from anon, authenticated;
revoke all on table public.comment_rate_limits from anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on table
  public.comment_posts,
  public.comment_replies,
  public.comment_likes,
  public.comment_reports,
  public.comment_images,
  public.comment_rate_limits
to service_role;

create or replace function public.consume_comment_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer,
  p_now timestamptz
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  next_count integer;
  window_end timestamptz;
begin
  window_end := p_now + make_interval(secs => p_window_seconds);
  insert into public.comment_rate_limits as rl (key, hit_count, expires_at)
  values (p_key, 1, window_end)
  on conflict (key) do update set
    hit_count = case when rl.expires_at <= p_now then 1 else rl.hit_count + 1 end,
    expires_at = case when rl.expires_at <= p_now then window_end else rl.expires_at end
  returning rl.hit_count into next_count;
  return next_count <= p_limit;
end;
$$;

revoke all on function public.consume_comment_rate_limit(text, integer, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.consume_comment_rate_limit(text, integer, integer, timestamptz) to service_role;

insert into storage.buckets (id, name, public)
values ('comment-images', 'comment-images', false)
on conflict (id) do update set public = false;

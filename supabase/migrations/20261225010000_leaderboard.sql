-- CopKnowledgeAide 每周匿名刷题排行榜（北京时间每周一重置）
-- 所有访问只经 Supabase Edge Function（service_role）；对 anon/authenticated 全部拒绝。

create table if not exists public.leaderboard_entries (
  week_start text not null,
  device_hash text not null,
  ip_hash text not null,
  nickname text not null,
  score integer not null check (score >= 0 and score <= 700),
  days integer not null check (days >= 0 and days <= 7),
  streak_days integer not null check (streak_days >= 0 and streak_days <= 60),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  primary key (week_start, device_hash)
);

create index if not exists leaderboard_entries_rank_idx
  on public.leaderboard_entries (week_start, score desc, days desc, updated_at asc);

alter table public.leaderboard_entries enable row level security;

revoke all on table public.leaderboard_entries from anon, authenticated;
grant select, insert, update, delete on table public.leaderboard_entries to service_role;

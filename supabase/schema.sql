-- ============================================================
-- TodoApp – Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- TODOS
create table if not exists todos (
  id          uuid default gen_random_uuid() primary key,
  uid         text not null,          -- Clerk user ID
  text        text not null,
  category    text default 'general',
  priority    text default 'none',
  completed   boolean default false,
  created_at  timestamptz default now()
);

create index if not exists todos_uid_idx on todos (uid);

-- CATEGORIES (custom/user-added only; defaults are hardcoded in the app)
create table if not exists categories (
  id          uuid default gen_random_uuid() primary key,
  uid         text not null,
  name        text not null,
  created_at  timestamptz default now(),
  unique (uid, name)
);

create index if not exists categories_uid_idx on categories (uid);

-- SHARES
create table if not exists shares (
  id                 uuid default gen_random_uuid() primary key,
  owner_uid          text not null,
  owner_email        text,
  category           text not null,
  viewer_email_lower text not null,
  permissions        text[] default array['read'],
  created_at         timestamptz default now(),
  unique (owner_uid, category, viewer_email_lower)
);

create index if not exists shares_owner_uid_idx on shares (owner_uid);
create index if not exists shares_viewer_email_idx on shares (viewer_email_lower);

-- ============================================================
-- Row Level Security
-- The app uses Clerk (not Supabase Auth), so auth.uid() is not
-- available. Disable RLS and rely on client-side uid filtering.
-- To harden later: integrate Clerk JWT with Supabase custom JWT.
-- ============================================================

-- Add due_date column (run this if the table already exists)
alter table todos add column if not exists due_date date;

alter table todos      disable row level security;
alter table categories disable row level security;
alter table shares     disable row level security;

-- ============================================================
-- Real-time replication
-- Required for instant sync across users via Supabase channels.
-- FULL identity means DELETE events carry the old row data.
-- ============================================================

alter table todos replica identity full;

-- ============================================================
-- Activity Log  (Feature 12)
-- Records who did what on shared todos.
-- ============================================================

create table if not exists activity_log (
  id          uuid    default gen_random_uuid() primary key,
  actor_uid   text    not null,
  actor_email text,
  todo_id     text    not null,
  todo_text   text    not null,
  action      text    not null,   -- 'completed' | 'uncompleted' | 'added' | 'deleted' | 'edited'
  category    text,
  owner_uid   text    not null,   -- UID of the todo's owner (used for access queries)
  created_at  timestamptz default now()
);

create index if not exists idx_activity_log_owner_uid  on activity_log (owner_uid);
create index if not exists idx_activity_log_created_at on activity_log (created_at desc);

alter table activity_log disable row level security;

-- ============================================================
-- Share Links  (Feature 13)
-- Read-only deep-link tokens per (owner, category).
-- ============================================================

create table if not exists share_links (
  id          uuid    default gen_random_uuid() primary key,
  token       uuid    default gen_random_uuid() unique not null,
  owner_uid   text    not null,
  owner_email text,
  category    text    not null,
  created_at  timestamptz default now(),
  expires_at  timestamptz,
  unique (owner_uid, category)
);

alter table share_links disable row level security;

do $$
begin
  alter publication supabase_realtime add table todos;
exception when sqlstate '42710' then
  null; -- already a member, safe to ignore
end $$;

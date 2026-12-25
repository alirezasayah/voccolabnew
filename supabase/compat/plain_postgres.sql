-- VOCCO Lab: PostgreSQL compatibility layer for PLAIN PostgreSQL 16 (ArvanCloud target, and the temporary dev database).
-- Apply ONCE, before the migrations in supabase/migrations. It recreates, in our own database, the small surface the SQL relies on:
--   * roles anon / authenticated / service_role (the Node API runs each request as `authenticated` after setting the user id)
--   * auth.users + auth.uid()/auth.jwt() (identity comes from the per-request setting `request.jwt.claims`, set by the Node server only)
--   * storage.* stand-ins and an (unused) publication so 0005 applies. Real-time is done by the Node WebSocket service, not by this publication.
-- Never run this on a Supabase project: Supabase already provides all of it.
do $$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  is_anonymous boolean not null default false,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
create schema if not exists storage;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, created_at timestamptz default now());
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
create publication supabase_realtime;

-- Added for the Node.js backend (not part of the old test stub):
alter table auth.users add column if not exists password_hash text;          -- Argon2id encoded hash, written only by the Node server. Never a plaintext password.
alter table auth.users add column if not exists created_at timestamptz not null default now();
create unique index if not exists auth_users_email_lower on auth.users (lower(email)) where email is not null;
create table if not exists auth.sessions (                                   -- server-side sessions: the cookie holds a random token, only its SHA-256 is stored
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists auth_sessions_user on auth.sessions(user_id);
revoke all on auth.users, auth.sessions from anon, authenticated;            -- API roles can never read hashes or tokens

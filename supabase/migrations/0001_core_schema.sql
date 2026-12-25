-- Class Contest core schema. Postgres is the source of truth.
-- Families: answer_check, exchange_interview (the two documented MVP families) and
-- match_build (added by a later explicit owner brief; see docs/SOURCE_OF_TRUTH.md, decision D-01).
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  role text not null default 'teacher' check (role in ('teacher','admin')),
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  meeting_provider text not null default '' check (char_length(meeting_provider) <= 60),
  meeting_url text not null default '' check (meeting_url = '' or meeting_url ~* '^https?://'),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes(teacher_id) where archived_at is null;

-- Roster entries are NOT auth users. A learner joins a session as an anonymous Supabase user;
-- teachers may optionally link the participant to a roster entry.
create table public.class_members (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  external_ref text not null default '',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (class_id, display_name)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  family text not null check (family in ('answer_check','exchange_interview','match_build')),
  format text not null check (char_length(format) between 2 and 40),
  title text not null default '' check (char_length(title) <= 160),
  status text not null default 'draft' check (status in ('draft','ready','archived')),
  current_version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (family = 'answer_check' and format in ('quiz')) or
    (family = 'exchange_interview' and format in ('interview','questionnaire','infogap','roleplay','fsw','board',
        'opinion','open_discussion','debate','advice','prediction','decision')) or
    (family = 'match_build' and format in ('mpairs','domino','sbuild','sortit','memory'))
  )
);
create index activities_owner_idx on public.activities(owner_id, updated_at desc) where status <> 'archived';

-- Every save creates an immutable version. `content` holds the full authoring document, answer keys included.
-- It is readable only by the owner (RLS). Learners only ever see the stripped snapshot copied into `sessions`.
create table public.activity_versions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  version int not null check (version >= 1),
  content jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 4000000),
  created_at timestamptz not null default now(),
  unique (activity_id, version)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  activity_id uuid references public.activities(id) on delete set null,
  activity_version int,
  title text not null default '',
  family text not null,
  format text not null,
  mode text not null default 'solo' check (mode in ('solo','pair','group','class')),
  join_code text not null unique check (join_code ~ '^[0-9]{6}$'),
  status text not null default 'lobby' check (status in ('lobby','live','ended')),
  locked boolean not null default false,
  max_participants int not null default 12 check (max_participants between 1 and 200),
  -- immutable, key-free copy of the activity content as it was at launch
  snapshot jsonb not null,
  settings jsonb not null default '{}'::jsonb,
  meeting_provider text not null default '',
  meeting_url text not null default '' check (meeting_url = '' or meeting_url ~* '^https?://'),
  meeting_share boolean not null default false,
  -- server-authoritative progression for teacher-paced activities
  current_index int not null default 0 check (current_index >= 0),
  q_state text not null default 'idle' check (q_state in ('idle','open','closed','revealed')),
  q_opened_at timestamptz,
  q_deadline timestamptz,
  revealed jsonb not null default '[]'::jsonb,
  runtime jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index sessions_teacher_idx on public.sessions(teacher_id, created_at desc);
create unique index sessions_open_code_idx on public.sessions(join_code) where status <> 'ended';

-- Private answer keys and explanations for a session. Never readable by learners except via reveal RPC.
create table public.session_keys (
  session_id uuid not null references public.sessions(id) on delete cascade,
  item_id text not null,
  key jsonb not null,
  primary key (session_id, item_id)
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  class_member_id uuid references public.class_members(id) on delete set null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 20),
  status text not null default 'joined' check (status in ('joined','removed')),
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (session_id, user_id)
);
create index participants_session_idx on public.participants(session_id);
create unique index participants_name_idx on public.participants(session_id, lower(display_name));

create table public.join_attempts (
  id bigserial primary key,
  user_id uuid not null,
  ok boolean not null,
  at timestamptz not null default now()
);
create index join_attempts_user_idx on public.join_attempts(user_id, at desc);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  kind text not null check (kind in ('pair','group')),
  label text not null default '',
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  role text not null default '',
  primary key (group_id, participant_id),
  unique (session_id, participant_id)
);

-- Server-graded answers. One row per participant per item; clients cannot write this table.
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  item_id text not null,
  answer jsonb not null check (pg_column_size(answer) < 20000),
  is_correct boolean,
  method text,
  points int not null default 0,
  response_ms int,
  submitted_at timestamptz not null default now(),
  unique (session_id, participant_id, item_id)
);
create index submissions_session_item_idx on public.submissions(session_id, item_id);

-- Single points ledger. The unique (session, participant, ref) constraint makes every award idempotent.
create table public.score_events (
  id bigserial primary key,
  session_id uuid not null references public.sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  kind text not null check (kind in ('answer','speed_bonus','participation','teacher','performance','completion')),
  points int not null check (points between -1000 and 1000),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (session_id, participant_id, ref)
);
create index score_events_session_idx on public.score_events(session_id, participant_id);

create table public.session_events (
  id bigserial primary key,
  session_id uuid not null references public.sessions(id) on delete cascade,
  actor_id uuid,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index session_events_session_idx on public.session_events(session_id, id);

-- Collaborative board persistence (live items). Permissions come from sessions.settings->'board'.
create table public.board_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  author_id uuid references public.participants(id) on delete set null,
  parent_id uuid references public.board_items(id) on delete set null,
  category text,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  x real, y real,
  position int not null default 0,
  approved boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index board_items_session_idx on public.board_items(session_id) where deleted_at is null;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger classes_touch before update on public.classes for each row execute function public.touch_updated_at();
create trigger activities_touch before update on public.activities for each row execute function public.touch_updated_at();
create trigger board_items_touch before update on public.board_items for each row execute function public.touch_updated_at();

-- A profile row is created for every non-anonymous sign-up. Anonymous (learner) users never get one,
-- so a join code can never grant teacher permissions.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.is_anonymous, false) = false then
    insert into public.profiles(id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name',''))
    on conflict (id) do nothing;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security. Default deny: every table has RLS enabled and clients get only the grants below.
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.activities enable row level security;
alter table public.activity_versions enable row level security;
alter table public.sessions enable row level security;
alter table public.session_keys enable row level security;
alter table public.participants enable row level security;
alter table public.join_attempts enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.submissions enable row level security;
alter table public.score_events enable row level security;
alter table public.session_events enable row level security;
alter table public.board_items enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Helper predicates are SECURITY DEFINER so policies can consult other tables without recursion.
create or replace function public.is_teacher() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('teacher','admin'))
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;
create or replace function public.owns_session(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sessions s where s.id = sid and s.teacher_id = auth.uid()) and public.is_teacher()
$$;
create or replace function public.in_session(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.participants p where p.session_id = sid and p.user_id = auth.uid() and p.status = 'joined')
$$;
create or replace function public.my_participant(sid uuid) returns uuid language sql stable security definer set search_path = public as $$
  select p.id from public.participants p where p.session_id = sid and p.user_id = auth.uid() and p.status = 'joined'
$$;
create or replace function public.in_group(gid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members gm join public.participants p on p.id = gm.participant_id
                 where gm.group_id = gid and p.user_id = auth.uid() and p.status = 'joined')
$$;
revoke all on function public.is_teacher(), public.owns_session(uuid), public.in_session(uuid), public.my_participant(uuid), public.in_group(uuid) from public;
grant execute on function public.is_teacher(), public.owns_session(uuid), public.in_session(uuid), public.my_participant(uuid), public.in_group(uuid) to authenticated;

-- profiles: read own; update display_name only (role is not client-writable)
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- classes and roster: teacher-owned
grant select, insert, update, delete on public.classes, public.class_members to authenticated;
create policy classes_owner on public.classes for all to authenticated
  using (teacher_id = auth.uid() and public.is_teacher()) with check (teacher_id = auth.uid() and public.is_teacher());
create policy members_owner on public.class_members for all to authenticated
  using (exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid()) and public.is_teacher())
  with check (exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid()) and public.is_teacher());

-- activities and versions: owner only. Versions are append-only (no update/delete grant).
grant select, insert, update, delete on public.activities to authenticated;
grant select, insert on public.activity_versions to authenticated;
create policy activities_owner on public.activities for all to authenticated
  using (owner_id = auth.uid() and public.is_teacher()) with check (owner_id = auth.uid() and public.is_teacher());
create policy versions_select on public.activity_versions for select to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id and a.owner_id = auth.uid()) and public.is_teacher());
create policy versions_insert on public.activity_versions for insert to authenticated
  with check (exists (select 1 from public.activities a where a.id = activity_id and a.owner_id = auth.uid()) and public.is_teacher());

-- sessions: teacher (owner) or a joined participant may read; every write goes through RPCs (except delete by owner)
grant select, delete on public.sessions to authenticated;
create policy sessions_select on public.sessions for select to authenticated
  using ((teacher_id = auth.uid() and public.is_teacher()) or public.in_session(id));
create policy sessions_delete on public.sessions for delete to authenticated using (teacher_id = auth.uid() and public.is_teacher());

-- answer keys: the owning teacher only
grant select on public.session_keys to authenticated;
create policy keys_owner on public.session_keys for select to authenticated using (public.owns_session(session_id));

-- participants: owner sees all; learners see classmates of their own session (name + status only exist here)
grant select on public.participants to authenticated;
create policy participants_select on public.participants for select to authenticated
  using (public.owns_session(session_id) or public.in_session(session_id));

-- groups: owner sees all; learners only the group they belong to
grant select on public.groups, public.group_members to authenticated;
create policy groups_select on public.groups for select to authenticated using (public.owns_session(session_id) or public.in_group(id));
create policy group_members_select on public.group_members for select to authenticated
  using (public.owns_session(session_id) or public.in_group(group_id));

-- submissions and scores: own rows, or all rows for the owning teacher. No client writes.
grant select on public.submissions, public.score_events to authenticated;
create policy submissions_select on public.submissions for select to authenticated
  using (public.owns_session(session_id) or participant_id = public.my_participant(session_id));
create policy scores_select on public.score_events for select to authenticated
  using (public.owns_session(session_id) or participant_id = public.my_participant(session_id));

-- event log: owner only
grant select on public.session_events to authenticated;
create policy events_owner on public.session_events for select to authenticated using (public.owns_session(session_id));

-- board: session members read approved items; owner reads everything. Writes go through RPCs.
grant select on public.board_items to authenticated;
create policy board_select on public.board_items for select to authenticated
  using (public.owns_session(session_id) or (public.in_session(session_id) and approved and deleted_at is null));

-- join_attempts has RLS enabled and no policy or grant: only SECURITY DEFINER functions touch it.

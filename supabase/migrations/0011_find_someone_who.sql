-- Find Someone Who (Exchange & Interview): each learner finds a classmate for every mission statement.
-- confirm = 'respondent': the classmate confirms on their own phone; confirm = 'self': the finder's record counts (self-reported).
create table public.fsw_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  finder_id uuid not null references public.participants(id) on delete cascade,
  mission_id text not null,
  who_id uuid references public.participants(id) on delete cascade,
  status text not null check (status in ('pending','recorded','confirmed','rejected','skipped')),
  rejected_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, finder_id, mission_id),
  check (who_id is distinct from finder_id)
);
create index fsw_records_session_idx on public.fsw_records(session_id);
create trigger fsw_records_touch before update on public.fsw_records for each row execute function public.touch_updated_at();
alter table public.fsw_records enable row level security;
grant select on public.fsw_records to authenticated;
create policy fsw_select on public.fsw_records for select to authenticated
  using (public.owns_session(session_id) or finder_id = public.my_participant(session_id) or who_id = public.my_participant(session_id));

create or replace function public.fsw_guard(p_session uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session);
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.format <> 'fsw' or s.family <> 'exchange_interview' then raise exception 'not_find_someone_who'; end if;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  return pid;
end $$;

create or replace function public.fsw_record(p_session uuid, p_mission text, p_who uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid; cur public.fsw_records; st text; out_id uuid;
begin
  pid := public.fsw_guard(p_session); select * into s from public.sessions where id = p_session;
  if not exists (select 1 from jsonb_array_elements(s.snapshot #> '{c,missions}') m where m->>'id' = p_mission and btrim(coalesce(m->>'text','')) <> '') then raise exception 'unknown_mission'; end if;
  if p_who = pid or not exists (select 1 from public.participants where id = p_who and session_id = s.id and status = 'joined') then raise exception 'invalid_classmate'; end if;
  select * into cur from public.fsw_records where session_id = s.id and finder_id = pid and mission_id = p_mission;
  if found and cur.status <> 'rejected' then raise exception 'mission_already_handled'; end if;
  if found and p_who = any(cur.rejected_ids) then raise exception 'classmate_already_said_no'; end if;
  if coalesce(s.snapshot #>> '{c,reuse}', 'diff') = 'diff' and exists (select 1 from public.fsw_records where session_id = s.id and finder_id = pid and mission_id <> p_mission and who_id = p_who and status in ('pending','recorded','confirmed')) then raise exception 'classmate_already_used'; end if;
  st := case when coalesce(s.snapshot #>> '{c,confirm}', 'respondent') = 'self' then 'recorded' else 'pending' end;
  if found then update public.fsw_records set who_id = p_who, status = st where id = cur.id returning id into out_id;
  else insert into public.fsw_records(session_id, finder_id, mission_id, who_id, status) values (s.id, pid, p_mission, p_who, st) returning id into out_id; end if;
  return out_id;
end $$;

create or replace function public.fsw_answer(p_record uuid, p_yes boolean) returns void language plpgsql security definer set search_path = public as $$
declare r public.fsw_records; s public.sessions; pid uuid;
begin
  select * into r from public.fsw_records where id = p_record;
  if not found then raise exception 'record_not_found'; end if;
  pid := public.fsw_guard(r.session_id);
  if r.who_id is distinct from pid then raise exception 'not_allowed' using errcode = '42501'; end if;
  if r.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_yes then update public.fsw_records set status = 'confirmed' where id = r.id;
  else update public.fsw_records set status = 'rejected', rejected_ids = rejected_ids || r.who_id, who_id = null where id = r.id; end if;
end $$;

create or replace function public.fsw_skip(p_session uuid, p_mission text) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid; cur public.fsw_records;
begin
  pid := public.fsw_guard(p_session); select * into s from public.sessions where id = p_session;
  if not exists (select 1 from jsonb_array_elements(s.snapshot #> '{c,missions}') m where m->>'id' = p_mission) then raise exception 'unknown_mission'; end if;
  select * into cur from public.fsw_records where session_id = s.id and finder_id = pid and mission_id = p_mission;
  if found and cur.status <> 'rejected' then raise exception 'mission_already_handled'; end if;
  if found then update public.fsw_records set status = 'skipped', who_id = null where id = cur.id;
  else insert into public.fsw_records(session_id, finder_id, mission_id, who_id, status) values (s.id, pid, p_mission, null, 'skipped'); end if;
end $$;

revoke all on function public.fsw_guard(uuid), public.fsw_record(uuid,text,uuid), public.fsw_answer(uuid,boolean), public.fsw_skip(uuid,text) from public, anon, authenticated;
grant execute on function public.fsw_record(uuid,text,uuid), public.fsw_answer(uuid,boolean), public.fsw_skip(uuid,text) to authenticated;
do $$ begin alter publication supabase_realtime add table public.fsw_records; exception when others then null; end $$;

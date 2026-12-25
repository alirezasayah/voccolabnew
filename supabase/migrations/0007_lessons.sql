-- AI Lesson Planner persistence (Phase 5). Lessons are first-class owner-only objects.
-- Reads go through RLS; ALL writes go through SECURITY DEFINER RPCs so the approval rule cannot be bypassed from the client.
-- The server stores and validates lesson JSON. It does NOT generate lessons (no AI provider is connected; see docs/ai-lesson-planner/12).
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default '' check (char_length(title) between 1 and 160),
  status text not null default 'draft' check (status in ('draft','approved','archived')),
  source_text text not null default '' check (char_length(source_text) <= 60000),
  structure jsonb not null check (jsonb_typeof(structure) = 'object' and pg_column_size(structure) <= 1500000),
  audit jsonb check (audit is null or jsonb_typeof(audit) = 'object'),
  audit_status text not null default 'not_audited' check (audit_status in ('not_audited','passed','passed_with_warnings','needs_review','failed')),
  registry_version text not null default '',
  generator_kind text not null default 'manual' check (generator_kind in ('manual','rule_based_baseline','llm')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lessons_owner_idx on public.lessons(owner_id, updated_at desc) where status <> 'archived';
create trigger lessons_touch before update on public.lessons for each row execute function public.touch_updated_at();

-- one row per time a lesson is run; stage progress is recorded by the teacher client. Launching a stage as a live activity needs
-- multi-activity sessions (Phase 1b) which are NOT built on the server: session_id stays optional and nothing here starts an activity.
create table public.lesson_runs (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  status text not null default 'running' check (status in ('running','completed','abandoned')),
  stage_progress jsonb not null default '{}'::jsonb check (jsonb_typeof(stage_progress) = 'object'),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index lesson_runs_lesson_idx on public.lesson_runs(lesson_id, started_at desc);

alter table public.lessons enable row level security;
alter table public.lesson_runs enable row level security;
create policy lessons_select on public.lessons for select to authenticated using (owner_id = auth.uid() and public.is_teacher());
create policy lessons_delete on public.lessons for delete to authenticated using (owner_id = auth.uid() and public.is_teacher());
create policy lesson_runs_select on public.lesson_runs for select to authenticated using (owner_id = auth.uid() and public.is_teacher());
revoke all on public.lessons, public.lesson_runs from anon, authenticated;
grant select, delete on public.lessons to authenticated;
grant select on public.lesson_runs to authenticated;

-- structural validation of the lesson JSON (the TypeScript planner validates the full contract; this is the server-side minimum)
create or replace function public.cc_validate_lesson(p jsonb) returns text[] language plpgsql immutable as $$
declare e text[] := '{}'; s jsonb; ids text[] := '{}'; sid text;
begin
  if coalesce((p->>'schemaVersion')::int, 0) <> 1 then e := array_append(e, 'schemaVersion must be 1'::text); end if;
  if jsonb_typeof(p->'stages') is distinct from 'array' then return array_append(e, 'stages must be an array'::text); end if;
  if jsonb_array_length(p->'stages') > 60 then e := array_append(e, 'too many stages'::text); end if;
  for s in select * from jsonb_array_elements(p->'stages') loop
    sid := s->>'id';
    if sid is null or sid = '' then e := array_append(e, 'stage without id'::text); elsif sid = any(ids) then e := array_append(e, ('duplicate stage id ' || sid)::text); else ids := array_append(ids, sid); end if;
    if coalesce((s->>'minutes')::numeric, 0) <= 0 then e := array_append(e, ('stage ' || coalesce(sid,'?') || ': minutes must be > 0')::text); end if;
    if jsonb_typeof(s->'sourceStepIds') is distinct from 'array' then e := array_append(e, ('stage ' || coalesce(sid,'?') || ': sourceStepIds missing')::text); end if;
  end loop;
  if jsonb_typeof(p->'traceability') is distinct from 'array' then e := array_append(e, 'traceability must be an array'::text); end if;
  return e;
end $$;

create or replace function public.save_lesson(p_id uuid, p_title text, p_source text, p_structure jsonb, p_audit jsonb, p_registry_version text, p_generator text)
returns uuid language plpgsql security definer set search_path = public as $$
declare errs text[]; st text; lid uuid := p_id; cur public.lessons;
begin
  perform public.cc_assert_teacher();
  errs := public.cc_validate_lesson(p_structure);
  if cardinality(errs) > 0 then raise exception 'invalid_lesson: %', array_to_string(errs, '; ') using errcode = '22023'; end if;
  st := coalesce(p_audit->>'overall', 'not_audited');
  if st not in ('not_audited','passed','passed_with_warnings','needs_review','failed') then raise exception 'invalid_audit_status' using errcode = '22023'; end if;
  if p_generator not in ('manual','rule_based_baseline','llm') then raise exception 'invalid_generator' using errcode = '22023'; end if;
  if lid is null then
    insert into public.lessons(owner_id,title,source_text,structure,audit,audit_status,registry_version,generator_kind)
    values (auth.uid(), btrim(p_title), coalesce(p_source,''), p_structure, p_audit, st, coalesce(p_registry_version,''), p_generator) returning lessons.id into lid;
  else
    select * into cur from public.lessons where lessons.id = lid and owner_id = auth.uid() for update;
    if not found then raise exception 'lesson_not_found' using errcode = '42501'; end if;
    -- editing an approved lesson sends it back to draft: approval always refers to exactly the content that was audited
    update public.lessons set title = btrim(p_title), source_text = coalesce(p_source,''), structure = p_structure, audit = p_audit, audit_status = st,
      registry_version = coalesce(p_registry_version,''), generator_kind = p_generator, version = version + 1,
      status = case when status = 'archived' then 'archived' else 'draft' end where lessons.id = lid;
  end if;
  return lid;
end $$;

create or replace function public.set_lesson_status(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
declare l public.lessons;
begin
  perform public.cc_assert_teacher();
  if p_status not in ('draft','approved','archived') then raise exception 'invalid_status' using errcode = '22023'; end if;
  select * into l from public.lessons where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'lesson_not_found' using errcode = '42501'; end if;
  if p_status = 'approved' and l.audit_status in ('failed','not_audited') then raise exception 'cannot_approve_%', l.audit_status using errcode = '22023'; end if;
  update public.lessons set status = p_status where id = p_id;
end $$;

create or replace function public.duplicate_lesson(p_id uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare l public.lessons; nid uuid;
begin
  perform public.cc_assert_teacher();
  select * into l from public.lessons where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'lesson_not_found' using errcode = '42501'; end if;
  insert into public.lessons(owner_id,title,source_text,structure,audit,audit_status,registry_version,generator_kind)
  values (auth.uid(), left(l.title || ' (copy)', 160), l.source_text, l.structure, l.audit, l.audit_status, l.registry_version, l.generator_kind) returning id into nid;
  return nid;
end $$;

create or replace function public.start_lesson_run(p_lesson uuid, p_session uuid default null) returns uuid language plpgsql security definer set search_path = public as $$
declare l public.lessons; rid uuid;
begin
  perform public.cc_assert_teacher();
  select * into l from public.lessons where id = p_lesson and owner_id = auth.uid();
  if not found then raise exception 'lesson_not_found' using errcode = '42501'; end if;
  if l.status <> 'approved' then raise exception 'lesson_not_approved' using errcode = '22023'; end if;
  if p_session is not null and not exists (select 1 from public.sessions where id = p_session and teacher_id = auth.uid()) then raise exception 'session_not_found' using errcode = '42501'; end if;
  insert into public.lesson_runs(lesson_id, owner_id, session_id) values (p_lesson, auth.uid(), p_session) returning id into rid;
  return rid;
end $$;

create or replace function public.record_lesson_stage(p_run uuid, p_stage text, p_state text) returns void language plpgsql security definer set search_path = public as $$
declare r public.lesson_runs;
begin
  perform public.cc_assert_teacher();
  if p_state not in ('pending','running','done','skipped') then raise exception 'invalid_state' using errcode = '22023'; end if;
  select * into r from public.lesson_runs where id = p_run and owner_id = auth.uid() for update;
  if not found then raise exception 'run_not_found' using errcode = '42501'; end if;
  if r.status <> 'running' then raise exception 'run_not_running' using errcode = '22023'; end if;
  if not exists (select 1 from public.lessons l, jsonb_array_elements(l.structure->'stages') s where l.id = r.lesson_id and s->>'id' = p_stage) then raise exception 'unknown_stage' using errcode = '22023'; end if;
  update public.lesson_runs set stage_progress = jsonb_set(stage_progress, array[p_stage], to_jsonb(p_state)) where id = p_run;
end $$;

create or replace function public.end_lesson_run(p_run uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.cc_assert_teacher();
  if p_status not in ('completed','abandoned') then raise exception 'invalid_status' using errcode = '22023'; end if;
  update public.lesson_runs set status = p_status, ended_at = now() where id = p_run and owner_id = auth.uid() and status = 'running';
  if not found then raise exception 'run_not_found' using errcode = '42501'; end if;
end $$;

revoke all on function public.cc_validate_lesson(jsonb), public.save_lesson(uuid,text,text,jsonb,jsonb,text,text), public.set_lesson_status(uuid,text), public.duplicate_lesson(uuid),
  public.start_lesson_run(uuid,uuid), public.record_lesson_stage(uuid,text,text), public.end_lesson_run(uuid,text) from public, anon;
revoke all on function public.cc_validate_lesson(jsonb) from authenticated;
grant execute on function public.save_lesson(uuid,text,text,jsonb,jsonb,text,text), public.set_lesson_status(uuid,text), public.duplicate_lesson(uuid),
  public.start_lesson_run(uuid,uuid), public.record_lesson_stage(uuid,text,text), public.end_lesson_run(uuid,text) to authenticated;

-- Role-play (Exchange & Interview): each partner reads private role cards, acts the scene step by step, optionally writes a reflection.
-- Role-specific cards (goal, private information, useful expressions) are moved out of the session snapshot into session_keys, so the
-- other partner's phone never receives them. A learner only gets the cards of their own role through rp_my_card.
-- NOT included yet: self/peer/teacher evaluation (needs the evaluation capability system).
create or replace function public.cc_launchable(family text, format text) returns boolean language sql immutable as $$
  select (family = 'answer_check' and format = 'quiz')
      or (family = 'exchange_interview' and format in ('interview','questionnaire','fsw','board','infogap','roleplay'))
$$;

create or replace function public.cc_roleplay_hide_cards() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb; i int := 0; nr jsonb := '[]'::jsonb; ids text[] := array['A','B'];
begin
  if new.format <> 'roleplay' or new.family <> 'exchange_interview' then return new; end if;
  for r in select * from jsonb_array_elements(coalesce(new.snapshot #> '{c,roles}', '[]'::jsonb)) loop
    exit when i >= 2;
    insert into public.session_keys(session_id, item_id, key) values (new.id, 'role_' || ids[i + 1],
      jsonb_build_object('type','role','goal', coalesce(r->>'goal',''), 'priv', coalesce(r->>'priv',''), 'expr', coalesce(r->>'expr',''), 'name', coalesce(r->>'name','')));
    nr := nr || jsonb_build_array(jsonb_build_object('name', coalesce(r->>'name','')));
    i := i + 1;
  end loop;
  update public.sessions set snapshot = jsonb_set(snapshot, '{c,roles}', nr) where id = new.id;
  return new;
end $$;
create trigger sessions_roleplay_hide after insert on public.sessions for each row execute function public.cc_roleplay_hide_cards();

create table public.rp_progress (
  session_id uuid not null references public.sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  step text not null default 'scene' check (step in ('scene','reflect','done')),
  stage int not null default 0 check (stage between 0 and 50),
  started_at timestamptz not null default now(),
  deadline timestamptz,
  reflection text check (reflection is null or char_length(reflection) <= 600),
  updated_at timestamptz not null default now(),
  primary key (session_id, participant_id)
);
create trigger rp_progress_touch before update on public.rp_progress for each row execute function public.touch_updated_at();
alter table public.rp_progress enable row level security;
grant select on public.rp_progress to authenticated;
create policy rp_progress_select on public.rp_progress for select to authenticated
  using (public.owns_session(session_id) or participant_id = public.my_participant(session_id));

create or replace function public.cc_rp_ctx(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid := public.my_participant(p_session); fmt text; role text;
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select format into fmt from public.sessions where id = p_session;
  if fmt <> 'roleplay' then raise exception 'not_a_roleplay'; end if;
  select gm.role into role from public.group_members gm where gm.session_id = p_session and gm.participant_id = pid;
  return jsonb_build_object('pid', pid, 'role', role);
end $$;

create or replace function public.rp_my_card(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); k jsonb; pr public.rp_progress;
begin
  if c->>'role' is null then return jsonb_build_object('role', null); end if;
  select key into k from public.session_keys where session_id = p_session and item_id = 'role_' || (c->>'role');
  select * into pr from public.rp_progress where session_id = p_session and participant_id = (c->>'pid')::uuid;
  return jsonb_build_object('role', c->>'role', 'card', jsonb_build_object('name', k->>'name', 'goal', k->>'goal', 'priv', k->>'priv', 'expr', k->>'expr'),
    'progress', case when pr.participant_id is null then null else jsonb_build_object('step', pr.step, 'stage', pr.stage, 'deadline', pr.deadline, 'reflection', pr.reflection) end);
end $$;

create or replace function public.rp_start(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions; mins numeric;
begin
  select * into s from public.sessions where id = p_session;
  if c->>'role' is null then raise exception 'no_partner_yet'; end if;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  mins := coalesce((s.snapshot #>> '{c,timer}')::numeric, 0);
  insert into public.rp_progress(session_id, participant_id, step, stage, deadline) values (s.id, (c->>'pid')::uuid, 'scene', 0, case when mins > 0 then now() + make_interval(secs => least(mins, 120) * 60) end)
    on conflict (session_id, participant_id) do nothing;
  return public.rp_my_card(p_session);
end $$;

create or replace function public.rp_next_stage(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions; n int;
begin
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  select count(*) into n from jsonb_array_elements(coalesce(s.snapshot #> '{c,stages}', '[]'::jsonb)) x where btrim(coalesce(x->>'prompt','')) <> '';
  update public.rp_progress set stage = stage + 1 where session_id = s.id and participant_id = (c->>'pid')::uuid and step = 'scene' and stage + 1 < greatest(n, 1);
  if not found then raise exception 'cannot_advance'; end if;
  return public.rp_my_card(p_session);
end $$;

-- Finish the scene. With a reflection step enabled the learner continues to it; otherwise the role-play is done.
create or replace function public.rp_finish(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions;
begin
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  update public.rp_progress set step = case when coalesce((s.snapshot #>> '{c,reflect}')::boolean, false) then 'reflect' else 'done' end
    where session_id = s.id and participant_id = (c->>'pid')::uuid and step = 'scene';
  if not found then raise exception 'not_in_scene'; end if;
  return public.rp_my_card(p_session);
end $$;

create or replace function public.rp_submit_reflection(p_session uuid, p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions; t text := btrim(coalesce(p_text, ''));
begin
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  if char_length(t) > 600 then raise exception 'invalid_reflection'; end if;
  update public.rp_progress set step = 'done', reflection = nullif(t, '') where session_id = s.id and participant_id = (c->>'pid')::uuid and step = 'reflect';
  if not found then raise exception 'not_in_reflection'; end if;
  return public.rp_my_card(p_session);
end $$;

revoke all on function public.cc_roleplay_hide_cards(), public.cc_rp_ctx(uuid), public.rp_my_card(uuid), public.rp_start(uuid), public.rp_next_stage(uuid), public.rp_finish(uuid), public.rp_submit_reflection(uuid,text) from public, anon, authenticated;
grant execute on function public.rp_my_card(uuid), public.rp_start(uuid), public.rp_next_stage(uuid), public.rp_finish(uuid), public.rp_submit_reflection(uuid,text) to authenticated;

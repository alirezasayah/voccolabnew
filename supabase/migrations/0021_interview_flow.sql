-- 0021: Interview step-by-step flow (prototype parity): one question at a time, the asker taps "Answer received",
-- roles switch for round 2, learners keep private notes. Progress is what learners report: the server cannot hear the conversation.
create table public.iv_state (
  session_id uuid not null references public.sessions(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  state jsonb not null default '{"round":0,"qi":0,"phase":"run","notes":{}}'::jsonb check (pg_column_size(state) < 60000),
  updated_at timestamptz not null default now(),
  primary key (session_id, group_id)
);
alter table public.iv_state enable row level security;
revoke all on public.iv_state from public, anon, authenticated;
grant select on public.iv_state to authenticated;
create policy iv_state_teacher on public.iv_state for select to authenticated using (public.owns_session(session_id));

-- Private view of the caller's pair state (their own notes only, never the partner's).
create or replace function public.cc_iv_view(st jsonb, pid uuid) returns jsonb language sql immutable as $$
  select jsonb_build_object('round', st->'round', 'qi', st->'qi', 'phase', st->>'phase', 'notes', coalesce(st->'notes'->(pid::text), '{}'::jsonb))
$$;

create or replace function public.iv_get(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid := public.my_participant(p_session); gid uuid; st jsonb;
begin
  if pid is null then raise exception 'not_in_session'; end if;
  select gm.group_id into gid from public.group_members gm where gm.session_id = p_session and gm.participant_id = pid;
  if gid is null then return jsonb_build_object('group', null); end if;
  select state into st from public.iv_state where session_id = p_session and group_id = gid;
  return jsonb_build_object('group', gid, 'state', public.cc_iv_view(coalesce(st, '{"round":0,"qi":0,"phase":"run","notes":{}}'::jsonb), pid));
end $$;

create or replace function public.iv_act(p_session uuid, p_action text, p_arg jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid := public.my_participant(p_session); s public.sessions; gid uuid; r text; st jsonb;
  c jsonb; recip boolean; nA int; nB int; rd int; qi int; n int; key text; txt text;
begin
  if pid is null then raise exception 'not_in_session'; end if;
  select * into s from public.sessions where id = p_session;
  if s.format <> 'interview' then raise exception 'wrong_format'; end if;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  if coalesce((s.runtime->>'paused')::boolean, false) then raise exception 'paused'; end if;
  if s.runtime->>'stage' = 'pre' then raise exception 'not_started'; end if;
  select gm.group_id, gm.role into gid, r from public.group_members gm where gm.session_id = p_session and gm.participant_id = pid;
  if gid is null then raise exception 'no_partner_yet'; end if;
  insert into public.iv_state(session_id, group_id) values (p_session, gid) on conflict do nothing;
  select state into st from public.iv_state where session_id = p_session and group_id = gid for update;
  c := s.snapshot->'c'; recip := coalesce((c->>'recip')::boolean, true);
  select count(*) into nA from jsonb_array_elements(coalesce(c->'setA', '[]'::jsonb)) x where btrim(coalesce(x->>'t', '')) <> '';
  if coalesce((c->>'same')::boolean, true) then nB := nA;
  else select count(*) into nB from jsonb_array_elements(coalesce(c->'setB', '[]'::jsonb)) x where btrim(coalesce(x->>'t', '')) <> ''; end if;
  rd := (st->>'round')::int; qi := (st->>'qi')::int;
  if p_action = 'next' then
    if st->>'phase' <> 'run' then return public.cc_iv_view(st, pid); end if;
    if (p_arg->>'round') is distinct from rd::text or (p_arg->>'qi') is distinct from qi::text then return public.cc_iv_view(st, pid); end if;  -- double tap or stale screen
    if (rd = 0 and r <> 'A') or (rd = 1 and r = 'A') then raise exception 'not_your_turn'; end if;
    n := case when rd = 0 then nA else nB end;
    if qi + 1 < n then st := jsonb_set(st, '{qi}', to_jsonb(qi + 1));
    elsif recip and rd = 0 and nB > 0 then st := jsonb_set(st, '{phase}', '"switch"');
    else st := jsonb_set(st, '{phase}', '"done"'); end if;
  elsif p_action = 'switch' then
    if st->>'phase' <> 'switch' then return public.cc_iv_view(st, pid); end if;
    st := jsonb_set(jsonb_set(jsonb_set(st, '{round}', '1'), '{qi}', '0'), '{phase}', '"run"');
  elsif p_action = 'note' then
    key := p_arg->>'key'; txt := left(coalesce(p_arg->>'text', ''), 500);
    if key is null or key !~ '^[01]-[0-9]{1,3}$' then raise exception 'bad_note_key'; end if;
    st := jsonb_set(st, array['notes', pid::text], coalesce(st->'notes'->(pid::text), '{}'::jsonb) || jsonb_build_object(key, txt), true);
  else raise exception 'bad_action'; end if;
  update public.iv_state set state = st, updated_at = now() where session_id = p_session and group_id = gid;
  return public.cc_iv_view(st, pid);
end $$;

revoke all on function public.cc_iv_view(jsonb, uuid), public.iv_get(uuid), public.iv_act(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.iv_get(uuid), public.iv_act(uuid, text, jsonb) to authenticated;

-- Information gap (Exchange & Interview): each partner holds half of the facts and must ask the other for the rest.
-- The correct values never leave the database for the other partner: they are moved out of the session snapshot into session_keys
-- (readable by nobody but security-definer functions). A learner only ever receives the values of the fields their own role owns.
create or replace function public.cc_launchable(family text, format text) returns boolean language sql immutable as $$
  select (family = 'answer_check' and format = 'quiz')
      or (family = 'exchange_interview' and format in ('interview','questionnaire','fsw','board','infogap'))
$$;

create or replace function public.cc_infogap_hide_values() returns trigger language plpgsql security definer set search_path = public as $$
declare f jsonb; nf jsonb := '[]'::jsonb;
begin
  if new.format <> 'infogap' or new.family <> 'exchange_interview' then return new; end if;
  for f in select * from jsonb_array_elements(coalesce(new.snapshot #> '{c,fields}', '[]'::jsonb)) loop
    insert into public.session_keys(session_id, item_id, key) values (new.id, f->>'id',
      jsonb_build_object('type','sa','owner', f->>'owner','label', f->>'label','accepted', (jsonb_build_array(f->'value') || coalesce((select jsonb_agg(btrim(x)) from unnest(string_to_array(coalesce(f->>'alts',''), '|')) x where btrim(x) <> ''), '[]'::jsonb)),
        'at', f->'at', 'cs', f->'cs', 'pt', f->'pt'));
    nf := nf || jsonb_build_array(f - 'value' - 'alts' - 'at' - 'cs' - 'pt');
  end loop;
  update public.sessions set snapshot = jsonb_set(snapshot, '{c,fields}', nf) where id = new.id;
  return new;
end $$;
create trigger sessions_infogap_hide after insert on public.sessions for each row execute function public.cc_infogap_hide_values();

create table public.ig_results (
  session_id uuid not null references public.sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  fs jsonb not null default '{}'::jsonb,           -- field id -> ok | bad | miss
  ok int not null default 0, total int not null default 0,
  done boolean not null default false, locked boolean not null default false, tries int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (session_id, participant_id)
);
alter table public.ig_results enable row level security;
grant select on public.ig_results to authenticated;
create policy ig_results_select on public.ig_results for select to authenticated
  using (public.owns_session(session_id) or participant_id = public.my_participant(session_id));

-- The learner's private card: the fields their role owns, their own latest result, and (only after reveal/lock) the correct values they were missing.
create or replace function public.ig_my_card(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); role text; own jsonb; res public.ig_results; reveal jsonb := null;
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.format <> 'infogap' then raise exception 'not_information_gap'; end if;
  select gm.role into role from public.group_members gm where gm.session_id = s.id and gm.participant_id = pid;
  if role is null then return jsonb_build_object('role', null); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', item_id, 'label', key->>'label', 'value', key #>> '{accepted,0}')), '[]'::jsonb) into own
    from public.session_keys where session_id = s.id and key->>'owner' = role;
  select * into res from public.ig_results where session_id = s.id and participant_id = pid;
  if coalesce((s.runtime->>'ig_reveal')::boolean, false) or coalesce(res.locked, false) then
    select coalesce(jsonb_agg(jsonb_build_object('id', item_id, 'value', key #>> '{accepted,0}')), '[]'::jsonb) into reveal from public.session_keys where session_id = s.id and key->>'owner' <> role;
  end if;
  return jsonb_build_object('role', role, 'own', own, 'reveal', reveal,
    'result', case when res.participant_id is null then null else jsonb_build_object('fs', res.fs, 'ok', res.ok, 'total', res.total, 'done', res.done, 'locked', res.locked, 'tries', res.tries, 'answers', res.answers) end);
end $$;

-- Check the answers a learner typed for the fields they do NOT own. Graded by the same matcher as quiz short answers.
create or replace function public.ig_check(p_session uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); role text; prev public.ig_results; k record; fs jsonb := '{}'::jsonb; n_ok int := 0; total int := 0; given text; g jsonb; is_done boolean; tr int; mt int; lock boolean; clean jsonb := '{}'::jsonb;
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.format <> 'infogap' then raise exception 'not_information_gap'; end if;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then raise exception 'invalid_answers'; end if;
  select gm.role into role from public.group_members gm where gm.session_id = s.id and gm.participant_id = pid;
  if role is null then raise exception 'no_partner_yet'; end if;
  select * into prev from public.ig_results where session_id = s.id and participant_id = pid;
  if found and (prev.done or prev.locked) then raise exception 'already_finished'; end if;
  for k in select item_id, key from public.session_keys where session_id = s.id and key->>'owner' <> role loop
    total := total + 1; given := btrim(coalesce(p_answers->>k.item_id, ''));
    if char_length(given) > 200 then raise exception 'invalid_answer'; end if;
    if given = '' then fs := fs || jsonb_build_object(k.item_id, 'miss'); continue; end if;
    clean := clean || jsonb_build_object(k.item_id, given);
    g := public.cc_grade(k.key, to_jsonb(given));
    if (g->>'ok')::boolean then fs := fs || jsonb_build_object(k.item_id, 'ok'); n_ok := n_ok + 1; else fs := fs || jsonb_build_object(k.item_id, 'bad'); end if;
  end loop;
  is_done := total > 0 and n_ok = total; tr := coalesce(prev.tries, 0) + 1; mt := coalesce((s.snapshot #>> '{c,maxTries}')::int, 0);
  lock := not is_done and mt > 0 and tr >= mt;
  insert into public.ig_results(session_id, participant_id, answers, fs, ok, total, done, locked, tries) values (s.id, pid, clean, fs, n_ok, total, is_done, lock, tr)
    on conflict (session_id, participant_id) do update set answers = excluded.answers, fs = excluded.fs, ok = excluded.ok, total = excluded.total, done = excluded.done, locked = excluded.locked, tries = excluded.tries, updated_at = now();
  return public.ig_my_card(p_session);
end $$;

revoke all on function public.ig_my_card(uuid), public.ig_check(uuid,jsonb), public.cc_infogap_hide_values() from public, anon;
grant execute on function public.ig_my_card(uuid), public.ig_check(uuid,jsonb) to authenticated;

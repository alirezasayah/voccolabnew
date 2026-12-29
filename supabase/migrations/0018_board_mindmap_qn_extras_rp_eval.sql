-- 0018: (1) mind map: move an idea (with its branch) under another idea
--       (2) questionnaire extras: points for interviews, class results shown to learners
--       (3) role-play evaluation: self rating, partner rating, teacher rating, kept apart from points

-- ------------------------------------------------------------ (1) mind map
create or replace function public.board_set_parent(p_item uuid, p_parent uuid) returns void language plpgsql security definer set search_path = public as $$
declare it public.board_items; s public.sessions; pid uuid; perms jsonb;
begin
  select * into it from public.board_items where id = p_item and deleted_at is null;
  if not found then raise exception 'item_not_found'; end if;
  select * into s from public.sessions where id = it.session_id;
  if s.family <> 'exchange_interview' or s.format <> 'board' or s.snapshot #>> '{c,type}' <> 'mind' then raise exception 'not_a_mind_map'; end if;
  pid := public.my_participant(it.session_id); perms := coalesce(s.settings->'board', '{}'::jsonb);
  if not public.owns_session(it.session_id) then
    if pid is null or it.author_id is distinct from pid or coalesce((perms->>'move')::boolean, true) = false then raise exception 'not_allowed' using errcode = '42501'; end if;
    if coalesce((s.runtime->>'board_locked')::boolean, false) then raise exception 'board_locked'; end if;
  end if;
  if p_parent is not null then
    if not exists (select 1 from public.board_items where id = p_parent and session_id = it.session_id and deleted_at is null) then raise exception 'invalid_parent' using errcode = '22023'; end if;
    if p_parent = p_item or exists (
      with recursive up(id, parent_id) as (select id, parent_id from public.board_items where id = p_parent union all select b.id, b.parent_id from public.board_items b join up on b.id = up.parent_id)
      select 1 from up where id = p_item) then raise exception 'cycle' using errcode = '22023'; end if;
  end if;
  update public.board_items set parent_id = p_parent where id = p_item;
end $$;

-- ------------------------------------------------------------ (2) questionnaire: points and results
-- Settings (in the activity content): rowPts = points per classmate interviewed (0 to 20), donePts = bonus for interviewing everyone required (0 to 50), auto = show results when everyone has finished.
create or replace function public.cc_survey_award() returns trigger language plpgsql security definer set search_path = public as $$
declare s public.sessions; rp int; dp int; need int; others int; n int;
begin
  select * into s from public.sessions where id = new.session_id;
  rp := greatest(0, least(coalesce((s.snapshot #>> '{c,rowPts}')::int, 0), 20)); dp := greatest(0, least(coalesce((s.snapshot #>> '{c,donePts}')::int, 0), 50));
  if rp > 0 then insert into public.score_events(session_id, participant_id, kind, points, ref) values (s.id, new.surveyor_id, 'participation', rp, 'qn:row:' || new.respondent_id) on conflict do nothing; end if;
  if dp > 0 then
    select count(*) - 1 into others from public.participants where session_id = s.id and status = 'joined';
    need := greatest(1, least(coalesce((s.snapshot #>> '{c,resp}')::int, 1), 10, greatest(others, 1)));
    select count(*) into n from public.survey_rows where session_id = s.id and surveyor_id = new.surveyor_id;
    if n >= need then insert into public.score_events(session_id, participant_id, kind, points, ref) values (s.id, new.surveyor_id, 'completion', dp, 'qn:done') on conflict do nothing; end if;
  end if;
  return new;
end $$;
create trigger survey_rows_award after insert on public.survey_rows for each row execute function public.cc_survey_award();

-- Class results: the teacher always; learners only after the teacher shows them (runtime.qn_revealed) or, with auto, when everyone has finished. Never any names.
create or replace function public.survey_results(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; teacher boolean := public.owns_session(p_session); pid uuid := public.my_participant(p_session); total int; done int; need int; vis boolean; qs jsonb; q jsonb; out jsonb := '[]'; t text; vals jsonb; ncount int;
begin
  if not teacher and pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.format <> 'questionnaire' then raise exception 'not_a_questionnaire'; end if;
  select count(*) into total from public.participants where session_id = s.id and status = 'joined';
  need := greatest(1, least(coalesce((s.snapshot #>> '{c,resp}')::int, 1), 10, greatest(total - 1, 1)));
  select count(*) into done from public.participants p where p.session_id = s.id and p.status = 'joined' and (select count(*) from public.survey_rows r where r.session_id = s.id and r.surveyor_id = p.id) >= need;
  vis := teacher or coalesce((s.runtime->>'qn_revealed')::boolean, false) or (coalesce((s.snapshot #>> '{c,auto}')::boolean, false) and total > 0 and done >= total);
  if not vis then return jsonb_build_object('visible', false, 'done', done, 'total', total); end if;
  qs := coalesce(s.snapshot #> '{c,qs}', '[]'::jsonb);
  for q in select * from jsonb_array_elements(qs) loop
    t := coalesce(q->>'type', 'text');
    select count(*) into ncount from public.survey_rows r where r.session_id = s.id and r.answers ? (q->>'id');
    if t in ('yesno','choice') then
      select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) into vals from (select r.answers->>(q->>'id') v, count(*) c from public.survey_rows r where r.session_id = s.id and r.answers ? (q->>'id') group by 1) z;
    elsif t = 'multi' then
      select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) into vals from (select e v, count(*) c from public.survey_rows r, jsonb_array_elements_text(r.answers->(q->>'id')) e where r.session_id = s.id and r.answers ? (q->>'id') group by 1) z;
    elsif t = 'number' then
      select jsonb_build_object('min', min(x), 'max', max(x), 'avg', round(avg(x)::numeric, 2)) into vals from (select (r.answers->>(q->>'id'))::numeric x from public.survey_rows r where r.session_id = s.id and r.answers ? (q->>'id')) z;
    else
      select coalesce(jsonb_agg(v), '[]'::jsonb) into vals from (select r.answers->>(q->>'id') v from public.survey_rows r where r.session_id = s.id and r.answers ? (q->>'id') order by random() limit 50) z;
    end if;
    out := out || jsonb_build_array(jsonb_build_object('id', q->>'id', 'text', q->>'text', 'type', t, 'n', ncount, 'data', coalesce(vals, 'null'::jsonb)));
  end loop;
  return jsonb_build_object('visible', true, 'done', done, 'total', total, 'questions', out);
end $$;

-- ------------------------------------------------------------ (3) role-play evaluation
alter table public.rp_progress drop constraint if exists rp_progress_step_check;
alter table public.rp_progress add constraint rp_progress_step_check check (step in ('scene','selfev','peerev','reflect','done'));

-- Evaluation settings (in the activity content): c.eval = { self:{on,prompt,scale}, peer:{on,criteria[],scale,comment}, teacher:{on} }.
create or replace function public.cc_rp_after(s public.sessions, from_step text) returns text language plpgsql immutable as $$
declare e jsonb := coalesce(s.snapshot #> '{c,eval}', '{}'::jsonb);
begin
  if from_step = 'scene' and coalesce((e #>> '{self,on}')::boolean, false) then return 'selfev'; end if;
  if from_step in ('scene','selfev') and coalesce((e #>> '{peer,on}')::boolean, false) then return 'peerev'; end if;
  if from_step in ('scene','selfev','peerev') and coalesce((s.snapshot #>> '{c,reflect}')::boolean, false) then return 'reflect'; end if;
  return 'done';
end $$;

create or replace function public.rp_finish(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions;
begin
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  update public.rp_progress set step = public.cc_rp_after(s, 'scene') where session_id = s.id and participant_id = (c->>'pid')::uuid and step = 'scene';
  if not found then raise exception 'not_in_scene'; end if;
  return public.rp_my_card(p_session);
end $$;

create table public.rp_evals (
  id bigserial primary key,
  session_id uuid not null references public.sessions(id) on delete cascade,
  kind text not null check (kind in ('self','peer','teacher')),
  by_participant uuid references public.participants(id) on delete cascade,      -- null for the teacher
  target_participant uuid not null references public.participants(id) on delete cascade,
  rating jsonb not null default '{}'::jsonb,
  body text not null default '' check (char_length(body) <= 300),
  created_at timestamptz not null default now()
);
create unique index rp_evals_once on public.rp_evals(session_id, kind, coalesce(by_participant, '00000000-0000-0000-0000-000000000000'::uuid), target_participant);
alter table public.rp_evals enable row level security;
revoke all on public.rp_evals from public, anon, authenticated;
grant select on public.rp_evals to authenticated;
create policy rp_evals_teacher on public.rp_evals for select to authenticated using (public.owns_session(session_id));

create or replace function public.rp_submit_self(p_session uuid, p_rating int, p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions; sc int; t text := btrim(coalesce(p_text, ''));
begin
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  sc := case when (s.snapshot #>> '{c,eval,self,scale}') = '3' then 3 else 5 end;
  if p_rating is null or p_rating not between 1 and sc or char_length(t) > 300 then raise exception 'invalid_rating'; end if;
  if not exists (select 1 from public.rp_progress where session_id = s.id and participant_id = (c->>'pid')::uuid and step = 'selfev') then raise exception 'not_in_self_rating'; end if;
  insert into public.rp_evals(session_id, kind, by_participant, target_participant, rating, body) values (s.id, 'self', (c->>'pid')::uuid, (c->>'pid')::uuid, jsonb_build_object('r', p_rating), t) on conflict do nothing;
  update public.rp_progress set step = public.cc_rp_after(s, 'selfev') where session_id = s.id and participant_id = (c->>'pid')::uuid and step = 'selfev';
  return public.rp_my_card(p_session);
end $$;

create or replace function public.rp_submit_peer(p_session uuid, p_ratings jsonb, p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_rp_ctx(p_session); s public.sessions; me uuid := (c->>'pid')::uuid; sc int; n int; i int; v jsonb; t text := btrim(coalesce(p_text, '')); cm text; partner uuid; clean jsonb := '{}'::jsonb;
begin
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  sc := case when (s.snapshot #>> '{c,eval,peer,scale}') = '3' then 3 else 5 end; cm := coalesce(s.snapshot #>> '{c,eval,peer,comment}', 'optional');
  select count(*) into n from jsonb_array_elements_text(coalesce(s.snapshot #> '{c,eval,peer,criteria}', '[]'::jsonb)) x where btrim(x) <> '';
  if p_ratings is null or jsonb_typeof(p_ratings) <> 'object' or n = 0 then raise exception 'invalid_rating'; end if;
  for i in 0..n - 1 loop
    v := p_ratings -> i::text;
    if v is null or jsonb_typeof(v) <> 'number' or (v #>> '{}')::int not between 1 and sc then raise exception 'rate_every_criterion'; end if;
    clean := clean || jsonb_build_object(i::text, (v #>> '{}')::int);
  end loop;
  if char_length(t) > 300 or (cm = 'required' and t = '') then raise exception 'comment_required'; end if;
  if not exists (select 1 from public.rp_progress where session_id = s.id and participant_id = me and step = 'peerev') then raise exception 'not_in_peer_rating'; end if;
  for partner in select gm2.participant_id from public.group_members gm1 join public.group_members gm2 on gm2.group_id = gm1.group_id and gm2.participant_id <> gm1.participant_id where gm1.participant_id = me and gm1.session_id = s.id loop
    insert into public.rp_evals(session_id, kind, by_participant, target_participant, rating, body) values (s.id, 'peer', me, partner, clean, t) on conflict do nothing;
  end loop;
  update public.rp_progress set step = public.cc_rp_after(s, 'peerev') where session_id = s.id and participant_id = me and step = 'peerev';
  return public.rp_my_card(p_session);
end $$;

create or replace function public.rp_teacher_rate(p_session uuid, p_participant uuid, p_value text) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if p_value not in ('meets','partly','not yet') then raise exception 'invalid_rating'; end if;
  if s.format <> 'roleplay' or not coalesce((s.snapshot #>> '{c,eval,teacher,on}')::boolean, false) then raise exception 'rating_not_enabled'; end if;
  if not exists (select 1 from public.rp_progress where session_id = s.id and participant_id = p_participant and step = 'done') then raise exception 'not_finished'; end if;
  insert into public.rp_evals(session_id, kind, by_participant, target_participant, rating, body) values (s.id, 'teacher', null, p_participant, jsonb_build_object('v', p_value), '')
    on conflict (session_id, kind, coalesce(by_participant, '00000000-0000-0000-0000-000000000000'::uuid), target_participant) do update set rating = excluded.rating;
end $$;

revoke all on function public.cc_survey_award(), public.cc_rp_after(public.sessions, text) from public, anon, authenticated;
revoke all on function public.board_set_parent(uuid, uuid), public.survey_results(uuid), public.rp_submit_self(uuid, int, text), public.rp_submit_peer(uuid, jsonb, text), public.rp_teacher_rate(uuid, uuid, text) from public, anon;
grant execute on function public.board_set_parent(uuid, uuid), public.survey_results(uuid), public.rp_submit_self(uuid, int, text), public.rp_submit_peer(uuid, jsonb, text), public.rp_teacher_rate(uuid, uuid, text) to authenticated;

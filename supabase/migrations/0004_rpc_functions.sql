-- All privileged operations are SECURITY DEFINER functions with an explicit caller check. Clients send commands;
-- they never write session state, scores, correctness or roles directly.

create or replace function public.cc_assert_teacher() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_teacher() then raise exception 'not_teacher' using errcode = '42501'; end if;
end $$;

create or replace function public.cc_session_for_teacher(sid uuid) returns public.sessions language plpgsql security definer set search_path = public as $$
declare s public.sessions;
begin
  perform public.cc_assert_teacher();
  select * into s from public.sessions where id = sid and teacher_id = auth.uid() for update;
  if not found then raise exception 'session_not_found' using errcode = '42501'; end if;
  return s;
end $$;

create or replace function public.cc_log(sid uuid, k text, p jsonb default '{}') returns void language sql security definer set search_path = public as $$
  insert into public.session_events(session_id, actor_id, kind, payload) values (sid, auth.uid(), k, coalesce(p, '{}'::jsonb)) $$;

-- Families/formats whose data layer is complete enough to launch. Everything else is rejected, never faked.
create or replace function public.cc_launchable(family text, format text) returns boolean language sql immutable as $$
  select (family = 'answer_check' and format = 'quiz')
      or (family = 'exchange_interview' and format in ('interview','questionnaire','fsw','board'))
$$;

-- ---------------------------------------------------------------- authoring
create or replace function public.save_activity(p_activity_id uuid, p_family text, p_format text, p_content jsonb, p_ready boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.activities; v int; issues text[];
begin
  perform public.cc_assert_teacher();
  if jsonb_typeof(p_content) <> 'object' then raise exception 'invalid_content'; end if;
  if p_activity_id is null then
    insert into public.activities(owner_id, family, format, title) values (auth.uid(), p_family, p_format, left(coalesce(p_content->>'title',''), 160)) returning * into a;
  else
    select * into a from public.activities where id = p_activity_id and owner_id = auth.uid() for update;
    if not found then raise exception 'activity_not_found' using errcode = '42501'; end if;
  end if;
  issues := public.cc_validate_activity(a.family, a.format, p_content);
  if p_ready and coalesce(array_length(issues,1),0) > 0 then
    return jsonb_build_object('saved', false, 'issues', to_jsonb(issues));
  end if;
  v := a.current_version + 1;
  insert into public.activity_versions(activity_id, version, content) values (a.id, v, p_content);
  update public.activities set current_version = v, title = left(coalesce(p_content->>'title',''), 160),
    status = case when p_ready then 'ready' else 'draft' end where id = a.id;
  return jsonb_build_object('saved', true, 'activity_id', a.id, 'version', v, 'status', case when p_ready then 'ready' else 'draft' end, 'issues', to_jsonb(issues));
end $$;

-- ---------------------------------------------------------------- sessions
create or replace function public.cc_new_code() returns text language plpgsql security definer set search_path = public as $$
declare c text; n int := 0;
begin
  loop
    c := lpad(((get_byte(gen_random_bytes(4),0)::bigint*16777216 + get_byte(gen_random_bytes(4),1)*65536 + get_byte(gen_random_bytes(4),2)*256 + get_byte(gen_random_bytes(4),3)) % 900000 + 100000)::text, 6, '0');
    exit when not exists (select 1 from public.sessions where join_code = c and status <> 'ended');
    n := n + 1; if n > 50 then raise exception 'no_free_code'; end if;
  end loop;
  return c;
end $$;

create or replace function public.create_session(p_activity_id uuid, p_class_id uuid default null, p_meeting_provider text default '', p_meeting_url text default '', p_meeting_share boolean default false, p_max int default 12)
returns public.sessions language plpgsql security definer set search_path = public as $$
declare a public.activities; doc jsonb; s public.sessions; q jsonb; mode text;
begin
  perform public.cc_assert_teacher();
  select * into a from public.activities where id = p_activity_id and owner_id = auth.uid();
  if not found then raise exception 'activity_not_found' using errcode = '42501'; end if;
  if a.status <> 'ready' then raise exception 'activity_not_ready'; end if;
  if not public.cc_launchable(a.family, a.format) then raise exception 'format_not_available_yet'; end if;
  if p_class_id is not null and not exists (select 1 from public.classes c where c.id = p_class_id and c.teacher_id = auth.uid()) then
    raise exception 'class_not_found' using errcode = '42501'; end if;
  if p_meeting_url <> '' and p_meeting_url !~* '^https?://' then raise exception 'invalid_meeting_url'; end if;
  select content into doc from public.activity_versions where activity_id = a.id and version = a.current_version;
  mode := coalesce(doc->>'mode', 'solo');
  insert into public.sessions(teacher_id, class_id, activity_id, activity_version, title, family, format, mode, join_code, max_participants,
      snapshot, settings, meeting_provider, meeting_url, meeting_share)
  values (auth.uid(), p_class_id, a.id, a.current_version, a.title, a.family, a.format, mode, public.cc_new_code(), greatest(1, least(coalesce(p_max,12), 200)),
      public.cc_strip_keys(doc), jsonb_build_object('set', coalesce(doc->'set','{}'::jsonb), 'pm', coalesce(doc->'pm','{}'::jsonb), 'cap', coalesce(doc->'cap','{}'::jsonb), 'board', coalesce(doc #> '{c,perms}','{}'::jsonb)),
      left(p_meeting_provider, 60), p_meeting_url, p_meeting_share)
  returning * into s;
  if a.family = 'answer_check' then
    for q in select * from jsonb_array_elements(doc #> '{c,qs}') loop
      insert into public.session_keys(session_id, item_id, key)
      values (s.id, q->>'id', jsonb_build_object('type', q->'type', 'correct', q->'correct', 'tf', q->'tf', 'accepted', q->'accepted',
        'blanks', q->'blanks', 'at', q->'at', 'cs', q->'cs', 'pt', q->'pt', 'expl', q->'expl', 'pts', q->'pts'));
    end loop;
  end if;
  perform public.cc_log(s.id, 'session_created', jsonb_build_object('activity', a.id, 'version', a.current_version));
  return s;
end $$;

create or replace function public.join_session(p_code text, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; p public.participants; nm text := btrim(coalesce(p_name,'')); base text; i int := 1; cnt int; recent int;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  -- rate limit: 20 attempts per 10 minutes per user
  select count(*) into recent from public.join_attempts where user_id = auth.uid() and at > now() - interval '10 minutes';
  if recent >= 20 then return jsonb_build_object('ok', false, 'error', 'too_many_attempts'); end if;
  insert into public.join_attempts(user_id, ok) values (auth.uid(), false);
  if char_length(nm) < 1 or char_length(nm) > 20 then return jsonb_build_object('ok', false, 'error', 'invalid_name'); end if;
  if p_code !~ '^[0-9]{6}$' then return jsonb_build_object('ok', false, 'error', 'invalid_code'); end if;
  select * into s from public.sessions where join_code = p_code and status <> 'ended' for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_code'); end if;
  select * into p from public.participants where session_id = s.id and user_id = auth.uid();
  if found then
    if p.status = 'removed' then return jsonb_build_object('ok', false, 'error', 'removed_from_session'); end if;
    update public.participants set last_seen = now() where id = p.id;       -- reconnect: same participant, no duplicate
  else
    if s.locked then return jsonb_build_object('ok', false, 'error', 'session_locked'); end if;
    select count(*) into cnt from public.participants where session_id = s.id and status = 'joined';
    if cnt >= s.max_participants then return jsonb_build_object('ok', false, 'error', 'session_full'); end if;
    base := nm;
    while exists (select 1 from public.participants where session_id = s.id and lower(display_name) = lower(nm)) loop
      i := i + 1; nm := left(base, 20 - char_length(i::text) - 1) || ' ' || i;
    end loop;
    insert into public.participants(session_id, user_id, display_name) values (s.id, auth.uid(), nm) returning * into p;
    perform public.cc_log(s.id, 'participant_joined', jsonb_build_object('participant', p.id));
  end if;
  update public.join_attempts set ok = true where id = (select max(id) from public.join_attempts where user_id = auth.uid());
  return jsonb_build_object('ok', true, 'session_id', s.id, 'participant_id', p.id, 'display_name', p.display_name);
end $$;

create or replace function public.heartbeat(p_session uuid) returns void language sql security definer set search_path = public as $$
  update public.participants set last_seen = now() where session_id = p_session and user_id = auth.uid() and status = 'joined' $$;

-- ---------------------------------------------------------------- teacher commands
create or replace function public.cc_set(s public.sessions) returns jsonb language sql immutable as $$ select coalesce(s.settings->'set','{}'::jsonb) $$;
create or replace function public.cc_nq(s public.sessions) returns int language sql immutable as $$ select coalesce(jsonb_array_length(s.snapshot #> '{c,qs}'), 0) $$;
create or replace function public.cc_qid(s public.sessions, idx int) returns text language sql immutable as $$ select s.snapshot #>> array['c','qs',idx::text,'id'] $$;

create or replace function public.cc_open_q(s public.sessions, idx int) returns void language plpgsql security definer set search_path = public as $$
declare t numeric := coalesce((s.settings #>> '{set,timer}')::numeric, 0);
begin
  update public.sessions set current_index = idx, q_state = 'open', q_opened_at = now(),
    q_deadline = case when t > 0 then now() + make_interval(secs => t) else null end,
    runtime = case when runtime ? 'spot' then runtime - 'spot' else runtime end
  where id = s.id;
  perform public.cc_log(s.id, 'question_opened', jsonb_build_object('index', idx));
end $$;

create or replace function public.cc_close_q(sid uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions; qid text;
begin
  select * into s from public.sessions where id = sid for update;
  if s.q_state <> 'open' then return; end if;
  qid := public.cc_qid(s, s.current_index);
  if coalesce(s.settings #>> '{set,fb}', 'teacher') = 'auto' then
    update public.sessions set q_state = 'revealed', revealed = case when revealed ? qid then revealed else revealed || to_jsonb(qid) end where id = sid;
  else
    update public.sessions set q_state = 'closed' where id = sid;
  end if;
  perform public.cc_log(sid, 'question_closed', jsonb_build_object('index', s.current_index));
end $$;

-- Lazily closes a question whose deadline passed (called from every read/submit path so no client timer is trusted).
create or replace function public.cc_tick(sid uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions;
begin
  select * into s from public.sessions where id = sid;
  if found and s.status = 'live' and s.q_state = 'open' and s.q_deadline is not null and now() > s.q_deadline then
    perform public.cc_close_q(sid);
  end if;
end $$;

create or replace function public.start_session(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if s.status <> 'lobby' then raise exception 'bad_state'; end if;
  update public.sessions set status = 'live', started_at = now() where id = s.id;
  if s.family = 'answer_check' and coalesce(s.settings #>> '{set,mode}', 'speed') <> 'free' and public.cc_nq(s) > 0 then
    perform public.cc_open_q(s, 0);
  end if;
  perform public.cc_log(s.id, 'session_started');
end $$;

create or replace function public.go_to_question(p_session uuid, p_index int) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if s.status <> 'live' then raise exception 'bad_state'; end if;
  if p_index < 0 or p_index >= public.cc_nq(s) then raise exception 'invalid_index'; end if;
  perform public.cc_open_q(s, p_index);
end $$;

create or replace function public.close_question(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if s.status <> 'live' then raise exception 'bad_state'; end if;
  perform public.cc_close_q(s.id);
end $$;

create or replace function public.reveal_question(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session); qid text;
begin
  if s.status <> 'live' or s.q_state not in ('open','closed') then raise exception 'bad_state'; end if;
  qid := public.cc_qid(s, s.current_index);
  update public.sessions set q_state = 'revealed', revealed = case when revealed ? qid then revealed else revealed || to_jsonb(qid) end where id = s.id;
  perform public.cc_log(s.id, 'question_revealed', jsonb_build_object('index', s.current_index));
end $$;

create or replace function public.lock_session(p_session uuid, p_locked boolean) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin update public.sessions set locked = p_locked where id = s.id; perform public.cc_log(s.id, 'lock', jsonb_build_object('locked', p_locked)); end $$;

create or replace function public.end_session(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if s.status = 'ended' then return; end if;
  update public.sessions set status = 'ended', ended_at = now(), q_state = case when q_state = 'open' then 'closed' else q_state end where id = s.id;
  perform public.cc_log(s.id, 'session_ended');
end $$;

create or replace function public.remove_participant(p_session uuid, p_participant uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  update public.participants set status = 'removed' where id = p_participant and session_id = s.id;
  perform public.cc_log(s.id, 'participant_removed', jsonb_build_object('participant', p_participant));
end $$;

create or replace function public.award_points(p_session uuid, p_participant uuid, p_points int, p_kind text default 'teacher', p_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session); total int; ref text := coalesce(p_ref, 'teacher:' || gen_random_uuid());
begin
  if p_kind not in ('teacher','participation','performance') then raise exception 'invalid_kind'; end if;
  if not exists (select 1 from public.participants where id = p_participant and session_id = s.id and status = 'joined') then raise exception 'participant_not_found'; end if;
  select coalesce(sum(points),0) into total from public.score_events where session_id = s.id and participant_id = p_participant;
  if total + p_points < 0 then raise exception 'score_cannot_be_negative'; end if;
  insert into public.score_events(session_id, participant_id, kind, points, ref) values (s.id, p_participant, p_kind, p_points, ref) on conflict do nothing;
end $$;

create or replace function public.set_spotlight(p_session uuid, p_participant uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if p_participant is not null and not exists (select 1 from public.participants where id = p_participant and session_id = s.id and status = 'joined') then raise exception 'participant_not_found'; end if;
  update public.sessions set runtime = case when p_participant is null then runtime - 'spot' else jsonb_set(runtime, '{spot}', to_jsonb(p_participant::text)) end where id = s.id;
end $$;

-- Teacher-run whole-class state (current question, selected learner, timers, participation marks). The teacher is trusted for it;
-- learners can only read it and raise a hand.
create or replace function public.set_runtime(p_session uuid, p_patch jsonb) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if jsonb_typeof(p_patch) <> 'object' or pg_column_size(p_patch) > 100000 then raise exception 'invalid_patch'; end if;
  update public.sessions set runtime = runtime || (p_patch - 'hands') where id = s.id;
end $$;

create or replace function public.raise_hand(p_session uuid, p_kind text default 'ans') returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); hands jsonb;
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  if p_kind not in ('ans','resp') then raise exception 'invalid_kind'; end if;
  select * into s from public.sessions where id = p_session for update;
  if s.status <> 'live' then raise exception 'bad_state'; end if;
  hands := coalesce(s.runtime->'hands', '[]'::jsonb);
  if exists (select 1 from jsonb_array_elements(hands) h where h->>'p' = pid::text) then
    hands := coalesce((select jsonb_agg(h) from jsonb_array_elements(hands) h where h->>'p' <> pid::text), '[]'::jsonb);   -- second tap cancels
  else
    hands := hands || jsonb_build_array(jsonb_build_object('p', pid, 'k', p_kind, 'at', now()));
  end if;
  update public.sessions set runtime = jsonb_set(runtime, '{hands}', hands) where id = s.id;
end $$;

-- Teacher-authored group plan (computed client-side by the engine, validated here)
create or replace function public.set_groups(p_session uuid, p_plan jsonb) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session); g jsonb; m jsonb; gid uuid; kind text := case when s.mode = 'pair' then 'pair' else 'group' end; seen uuid[] := '{}'; pid uuid;
begin
  if s.mode not in ('pair','group') then raise exception 'mode_has_no_groups'; end if;
  if jsonb_typeof(p_plan) <> 'array' then raise exception 'invalid_plan'; end if;
  delete from public.groups where session_id = s.id;
  for g in select * from jsonb_array_elements(p_plan) loop
    insert into public.groups(session_id, kind, label) values (s.id, kind, coalesce(g->>'label','')) returning id into gid;
    for m in select * from jsonb_array_elements(g->'members') loop
      pid := (m->>'participant')::uuid;
      if pid = any(seen) then raise exception 'participant_in_two_groups'; end if;
      if not exists (select 1 from public.participants where id = pid and session_id = s.id and status = 'joined') then raise exception 'participant_not_found'; end if;
      seen := seen || pid;
      insert into public.group_members(group_id, session_id, participant_id, role) values (gid, s.id, pid, coalesce(m->>'role',''));
    end loop;
  end loop;
  perform public.cc_log(s.id, 'groups_set', jsonb_build_object('groups', jsonb_array_length(p_plan)));
end $$;

-- ---------------------------------------------------------------- learner commands
create or replace function public.submit_answer(p_session uuid, p_item text, p_answer jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid; k jsonb; q_idx int; g jsonb; ok boolean; pts int := 0; place int := null; mode text; free boolean; set_ jsonb;
  qp int; bonus int := 0; correct_before int; answered int; part int; started timestamptz; mine int; total int; scoring boolean := true; closed boolean := false;
  nparts int; nsubs int; resp int;
begin
  pid := public.my_participant(p_session);
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  -- serialise submissions per session: makes "first correct wins" and "first 3" race-free
  select * into s from public.sessions where id = p_session for update;
  if s.family <> 'answer_check' then return jsonb_build_object('accepted', false, 'reason', 'not_an_answer_activity'); end if;
  if s.status <> 'live' then return jsonb_build_object('accepted', false, 'reason', 'session_not_live'); end if;
  perform public.cc_tick(p_session);
  select * into s from public.sessions where id = p_session;
  set_ := coalesce(s.settings->'set','{}'::jsonb);
  mode := coalesce(set_->>'mode','speed'); free := mode = 'free';
  select i - 1 into q_idx from jsonb_array_elements(s.snapshot #> '{c,qs}') with ordinality t(q, i) where q->>'id' = p_item;
  if q_idx is null then return jsonb_build_object('accepted', false, 'reason', 'unknown_item'); end if;
  if exists (select 1 from public.submissions where session_id = s.id and participant_id = pid and item_id = p_item) then
    return jsonb_build_object('accepted', false, 'reason', 'already_answered');      -- idempotent: a retry never double-scores
  end if;
  if free then
    select count(*) into mine from public.submissions where session_id = s.id and participant_id = pid;
    if mine <> q_idx then return jsonb_build_object('accepted', false, 'reason', 'not_your_current_item'); end if;
  else
    if s.q_state <> 'open' then return jsonb_build_object('accepted', false, 'reason', 'submissions_closed'); end if;
    if q_idx <> s.current_index then return jsonb_build_object('accepted', false, 'reason', 'not_the_open_question'); end if;
    if s.q_deadline is not null and now() > s.q_deadline + interval '400 milliseconds' then return jsonb_build_object('accepted', false, 'reason', 'time_is_up'); end if;
    if s.mode = 'class' and coalesce(s.settings #>> '{pm,class,pick}', 'all') <> 'all' and coalesce(s.runtime->>'spot','') <> pid::text then
      return jsonb_build_object('accepted', false, 'reason', 'not_the_chosen_learner'); end if;
  end if;
  select key into k from public.session_keys where session_id = s.id and item_id = p_item;
  if not public.cc_has_answer(k, p_answer) then return jsonb_build_object('accepted', false, 'reason', 'empty_answer'); end if;
  g := public.cc_grade(k, p_answer); ok := (g->>'ok')::boolean;
  qp := coalesce((k->>'pts')::int, 10);
  if ok then
    if mode = 'speed' then
      select count(*) into correct_before from public.submissions where session_id = s.id and item_id = p_item and is_correct;
      if correct_before = 0 then
        pts := qp; place := 1;
        if coalesce((set_->>'bonus')::numeric,0) > 0 and s.q_deadline is not null and s.q_opened_at is not null then
          bonus := round((set_->>'bonus')::numeric * greatest(0, extract(epoch from (s.q_deadline - now())) / greatest(1, extract(epoch from (s.q_deadline - s.q_opened_at)))))::int;
        end if;
      end if;
    elsif mode = 'first3' then
      select count(*) into correct_before from public.submissions where session_id = s.id and item_id = p_item and is_correct;
      if correct_before < 3 then pts := coalesce((set_ #>> array['rew', correct_before::text])::int, 0); place := correct_before + 1; end if;
    else pts := qp; end if;
  end if;
  if s.mode = 'class' and (s.settings #>> '{pm,class,scoring}') = 'false' then pts := 0; bonus := 0; end if;
  insert into public.submissions(session_id, participant_id, item_id, answer, is_correct, method, points, response_ms)
    values (s.id, pid, p_item, p_answer, ok, g->>'method', pts + bonus,
            case when s.q_opened_at is null then null else (extract(epoch from (now() - s.q_opened_at)) * 1000)::int end);
  if pts <> 0 then insert into public.score_events(session_id, participant_id, kind, points, ref) values (s.id, pid, 'answer', pts, 'ans:' || p_item) on conflict do nothing; end if;
  if bonus <> 0 then insert into public.score_events(session_id, participant_id, kind, points, ref) values (s.id, pid, 'speed_bonus', bonus, 'bonus:' || p_item) on conflict do nothing; end if;
  part := coalesce((s.settings #>> '{cap,reward,participation}')::int, 0);
  if part > 0 and coalesce((s.settings #>> '{cap,reward,on}')::boolean, false) then
    insert into public.score_events(session_id, participant_id, kind, points, ref) values (s.id, pid, 'participation', part, 'part:' || p_item) on conflict do nothing; end if;
  -- auto-close rules (same as the prototype): speed closes on the winner, first3 after three winners, otherwise when everyone answered
  if not free then
    select count(*) into nparts from public.participants where session_id = s.id and status = 'joined';
    select count(*) into nsubs from public.submissions where session_id = s.id and item_id = p_item;
    if (mode = 'speed' and place = 1) or (mode = 'first3' and place = 3)
       or (s.mode = 'class' and coalesce(s.settings #>> '{pm,class,pick}', 'all') <> 'all') or nsubs >= nparts then
      perform public.cc_close_q(s.id); closed := true;
    end if;
  end if;
  if free then
    -- free mode gives instant feedback, so correctness is returned immediately
    return jsonb_build_object('accepted', true, 'correct', ok, 'points', pts + bonus, 'explanation', k->>'expl', 'closed', false);
  end if;
  return jsonb_build_object('accepted', true, 'closed', closed);     -- correctness stays private until the teacher/auto reveal
end $$;

-- Reveal payload for the questions the teacher has revealed (answer key + explanation + the caller's own result).
create or replace function public.get_reveals(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); out jsonb := '[]'::jsonb; item text; k jsonb; sub public.submissions; free boolean;
begin
  if pid is null and not public.owns_session(p_session) then raise exception 'not_in_session' using errcode = '42501'; end if;
  perform public.cc_tick(p_session);
  select * into s from public.sessions where id = p_session;
  free := coalesce(s.settings #>> '{set,mode}', 'speed') = 'free';
  for item in select q->>'id' from jsonb_array_elements(s.snapshot #> '{c,qs}') q loop
    if free then
      if not exists (select 1 from public.submissions x where x.session_id = s.id and x.participant_id = pid and x.item_id = item) and not public.owns_session(p_session) then continue; end if;
    elsif not s.revealed ? item then continue; end if;
    select key into k from public.session_keys where session_id = s.id and item_id = item;
    select * into sub from public.submissions x where x.session_id = s.id and x.participant_id = pid and x.item_id = item;
    out := out || jsonb_build_array(jsonb_build_object('item_id', item, 'key', k - 'pts',
      'my_answer', sub.answer, 'my_correct', sub.is_correct, 'my_points', sub.points, 'answered', sub.id is not null));
  end loop;
  return out;
end $$;

-- Leaderboard: only points from revealed items (or free mode) count, so scores never leak correctness early.
create or replace function public.get_leaderboard(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); teacher boolean := public.owns_session(p_session); free boolean; rows jsonb;
begin
  if pid is null and not teacher then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if not teacher and coalesce((s.settings #>> '{set,lb}')::boolean, true) = false then
    return jsonb_build_object('visible', false, 'rows', '[]'::jsonb);
  end if;
  free := coalesce(s.settings #>> '{set,mode}', 'speed') = 'free';
  select coalesce(jsonb_agg(r order by (r->>'rank')::int, r->>'name'), '[]'::jsonb) into rows from (
    select jsonb_build_object('participant', id, 'name', display_name, 'points', pts, 'rank', rank() over (order by pts desc)) r from (
      select p.id, p.display_name, coalesce((select sum(e.points) from public.score_events e where e.session_id = s.id and e.participant_id = p.id
          and (teacher or free or e.kind not in ('answer','speed_bonus') or s.revealed ? split_part(e.ref, ':', 2))), 0) pts
      from public.participants p where p.session_id = s.id and p.status = 'joined') t) u;
  return jsonb_build_object('visible', true, 'rows', rows);
end $$;

-- Canonical state for refresh/reconnect. Everything a learner needs, nothing private.
create or replace function public.get_my_state(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; p public.participants; subs jsonb;
begin
  select * into p from public.participants where session_id = p_session and user_id = auth.uid();
  if not found then raise exception 'not_in_session' using errcode = '42501'; end if;
  if p.status = 'removed' then return jsonb_build_object('removed', true); end if;
  perform public.cc_tick(p_session);
  select * into s from public.sessions where id = p_session;
  update public.participants set last_seen = now() where id = p.id;
  select coalesce(jsonb_agg(jsonb_build_object('item_id', item_id, 'submitted_at', submitted_at)), '[]'::jsonb) into subs
    from public.submissions where session_id = s.id and participant_id = p.id;
  return jsonb_build_object(
    'server_time', now(),
    'session', jsonb_build_object('id', s.id, 'title', s.title, 'family', s.family, 'format', s.format, 'mode', s.mode, 'status', s.status,
      'locked', s.locked, 'current_index', s.current_index, 'q_state', s.q_state, 'q_deadline', s.q_deadline, 'revealed', s.revealed,
      'snapshot', s.snapshot, 'settings', s.settings, 'runtime', s.runtime,
      'meeting', case when s.meeting_share and s.meeting_url <> '' then jsonb_build_object('provider', s.meeting_provider, 'url', s.meeting_url) else null end),
    'participant', jsonb_build_object('id', p.id, 'display_name', p.display_name),
    'answered', subs);
end $$;

-- Collaborative board commands
create or replace function public.board_add_item(p_session uuid, p_body text, p_category text default null, p_parent uuid default null, p_x real default null, p_y real default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); teacher boolean := public.owns_session(p_session); new_id uuid; perms jsonb; n int;
begin
  if pid is null and not teacher then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  perms := coalesce(s.settings->'board', '{}'::jsonb);
  if not teacher then
    if coalesce((s.runtime->>'board_locked')::boolean, false) then raise exception 'board_locked'; end if;
    if coalesce((perms->>'add')::boolean, true) = false then raise exception 'not_allowed'; end if;
    select count(*) into n from public.board_items where session_id = s.id and author_id = pid and deleted_at is null;
    if n >= 200 then raise exception 'too_many_items'; end if;
  end if;
  if p_parent is not null and not exists (select 1 from public.board_items where id = p_parent and session_id = s.id) then raise exception 'invalid_parent'; end if;
  insert into public.board_items(session_id, author_id, parent_id, category, body, x, y, approved)
    values (s.id, pid, p_parent, p_category, btrim(p_body), p_x, p_y, teacher or coalesce((perms->>'approve')::boolean, false) = false) returning board_items.id into new_id;
  return new_id;
end $$;

create or replace function public.board_edit_item(p_item uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare it public.board_items; pid uuid; teacher boolean; perms jsonb;
begin
  select * into it from public.board_items where id = p_item and deleted_at is null;
  if not found then raise exception 'item_not_found'; end if;
  teacher := public.owns_session(it.session_id); pid := public.my_participant(it.session_id);
  select coalesce(settings->'board', '{}'::jsonb) into perms from public.sessions where id = it.session_id;
  if not teacher and not ((it.author_id = pid and coalesce((perms->>'editOwn')::boolean, true)) or (pid is not null and coalesce((perms->>'editOthers')::boolean, false))) then
    raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.board_items set body = btrim(p_body) where id = p_item;
end $$;

create or replace function public.board_delete_item(p_item uuid) returns void language plpgsql security definer set search_path = public as $$
declare it public.board_items; pid uuid; teacher boolean; perms jsonb;
begin
  select * into it from public.board_items where id = p_item and deleted_at is null;
  if not found then raise exception 'item_not_found'; end if;
  teacher := public.owns_session(it.session_id); pid := public.my_participant(it.session_id);
  select coalesce(settings->'board', '{}'::jsonb) into perms from public.sessions where id = it.session_id;
  if not teacher and not (it.author_id = pid and coalesce((perms->>'del')::boolean, false)) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.board_items set deleted_at = now() where id = p_item;
end $$;

-- Execution rights: nothing is callable by anon; only authenticated callers (teachers and anonymous learners) get the RPCs.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname !~ '^cc_(bnorm|ptime|pnum|match|grade|has_answer|strip_keys|validate_activity|launchable)$' and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon', f.sig);
  end loop;
end $$;
revoke all on function public.cc_assert_teacher(), public.cc_session_for_teacher(uuid), public.cc_log(uuid,text,jsonb), public.cc_new_code(),
  public.cc_open_q(public.sessions,int), public.cc_close_q(uuid), public.cc_tick(uuid), public.cc_set(public.sessions), public.cc_nq(public.sessions), public.cc_qid(public.sessions,int) from authenticated;
grant execute on function
  public.save_activity(uuid,text,text,jsonb,boolean), public.create_session(uuid,uuid,text,text,boolean,int), public.join_session(text,text), public.heartbeat(uuid),
  public.start_session(uuid), public.go_to_question(uuid,int), public.close_question(uuid), public.reveal_question(uuid), public.lock_session(uuid,boolean),
  public.end_session(uuid), public.remove_participant(uuid,uuid), public.award_points(uuid,uuid,int,text,text), public.set_spotlight(uuid,uuid),
  public.set_runtime(uuid,jsonb), public.raise_hand(uuid,text), public.set_groups(uuid,jsonb), public.submit_answer(uuid,text,jsonb),
  public.get_reveals(uuid), public.get_leaderboard(uuid), public.get_my_state(uuid),
  public.board_add_item(uuid,text,text,uuid,real,real), public.board_edit_item(uuid,text), public.board_delete_item(uuid) to authenticated;

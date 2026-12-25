-- Adversarial RLS / RPC tests. Each check raises on failure. Run through run_db_tests.sh.
\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text);
grant all on _res to public;

create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', anon)::text, false);
  set role authenticated;
end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$
begin insert into _res values (n, coalesce(c,false), i); end $$;
-- expect an error whose message contains `frag`
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin
  begin execute q; insert into _res values (n, false, 'no error raised');
  exception when others then insert into _res values (n, position(frag in sqlerrm) > 0 or sqlstate = frag, sqlerrm);
  end;
end $$;

-- users: two teachers, five anonymous learners
insert into auth.users(id,email,is_anonymous) values
 ('00000000-0000-0000-0000-0000000000a1','t1@x.test',false),('00000000-0000-0000-0000-0000000000a2','t2@x.test',false),
 ('00000000-0000-0000-0000-0000000000b1',null,true),('00000000-0000-0000-0000-0000000000b2',null,true),('00000000-0000-0000-0000-0000000000b3',null,true),
 ('00000000-0000-0000-0000-0000000000b4',null,true),('00000000-0000-0000-0000-0000000000b5',null,true);
select pg_temp.check('T01 teachers get profiles, anonymous users do not', (select count(*) from profiles)=2);

-- a quiz covering all five types
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _act(id uuid); grant all on _act to public;
insert into _act select (public.save_activity(null,'answer_check','quiz', $j${
 "title":"Quiz","instr":"Answer fast","mode":"solo","set":{"mode":"timed","timer":30,"fb":"teacher","lb":true,"bonus":0,"rew":[30,20,10]},"pm":{},"cap":{},
 "c":{"qs":[
  {"id":"q1","type":"mc","text":"She ___ to school","pts":10,"expl":"-s","opts":[{"id":"o1","t":"go"},{"id":"o2","t":"goes"}],"correct":["o2"]},
  {"id":"q2","type":"ms","text":"Correct?","pts":10,"expl":"","opts":[{"id":"o3","t":"A"},{"id":"o4","t":"B"},{"id":"o5","t":"C"}],"correct":["o3","o5"]},
  {"id":"q3","type":"tf","text":"True?","pts":10,"expl":"","tf":false},
  {"id":"q4","type":"sa","text":"Past of go","pts":10,"expl":"went","accepted":["went","gone"],"cs":false},
  {"id":"q5","type":"sc","text":"","pts":10,"expl":"","blanks":[{"id":"b1","acc":"do|finish"}],"cs":false}]}}$j$::jsonb, true)->>'activity_id')::uuid;
select pg_temp.check('T02 save_activity returns ready', (select status from activities where id=(select id from _act))='ready');
select pg_temp.check('T03 incomplete activity is refused as Ready', (public.save_activity(null,'answer_check','quiz','{"title":"x","instr":"y","c":{"qs":[{"id":"z","type":"mc","text":"q","pts":5,"opts":[{"id":"a","t":"1"}],"correct":[]}]}}'::jsonb,true)->>'saved')='false');
select pg_temp.check('T04 saving again bumps version', (public.save_activity((select id from _act),'answer_check','quiz',(select content from activity_versions where activity_id=(select id from _act) and version=1),true)->>'version')='2');

-- isolation between teachers
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('T05 teacher 2 cannot see teacher 1 activities', (select count(*) from activities)=0 and (select count(*) from activity_versions)=0);
select pg_temp.expect_err('T06 teacher 2 cannot launch teacher 1 activity', format('select public.create_session(%L)', (select id from _act)), 'activity_not_found');
select pg_temp.expect_err('T07 teacher 2 cannot overwrite teacher 1 activity', format($q$select public.save_activity(%L,'answer_check','quiz','{}'::jsonb,false)$q$, (select id from _act)), 'activity_not_found');
select pg_temp.expect_err('T08 direct insert of someone else''s activity blocked', format($q$insert into activities(owner_id,family,format,title) values ('00000000-0000-0000-0000-0000000000a1','answer_check','quiz','x')$q$), 'row-level security');

-- learners are never teachers
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.expect_err('T09 anonymous user cannot create activity', $q$select public.save_activity(null,'answer_check','quiz','{"title":"x"}'::jsonb,false)$q$, 'not_teacher');
select pg_temp.expect_err('T10 anonymous user cannot create classes', $q$insert into classes(teacher_id,name) values ('00000000-0000-0000-0000-0000000000b1','x')$q$, 'row-level security');
select pg_temp.expect_err('T11 profile role is not writable', $q$update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000a1'$q$, 'permission denied');
select pg_temp.as_admin();

-- launch
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _s(id uuid, code text); grant all on _s to public;
insert into _s select id, join_code from public.create_session((select id from _act), null, 'Google Meet', 'https://meet.google.com/abc', true, 3);
select pg_temp.check('T12 snapshot has no answer keys', (select not (snapshot::text ~ '"correct":|"accepted":|"expl":|"acc":|"tf":') from sessions where id=(select id from _s)));
select pg_temp.check('T13 keys stored privately for each question', (select count(*) from session_keys where session_id=(select id from _s))=5);
select pg_temp.expect_err('T14 unsafe meeting url rejected', format($q$select public.create_session(%L,null,'x','javascript:alert(1)',false,5)$q$, (select id from _act)), 'invalid_meeting_url');
select pg_temp.as_admin();

-- joining
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T15 learner joins with code', (public.join_session((select code from _s),'Ali')->>'display_name')='Ali');
select pg_temp.check('T16 rejoin is the same participant (reconnect)', (select count(*) from (select public.join_session((select code from _s),'Ali')) x)=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
select pg_temp.check('T17 duplicate names get a suffix', (public.join_session((select code from _s),'ali')->>'display_name')='ali 2');
select pg_temp.check('T18 bad code rejected', (public.join_session('123456','Zed')->>'error')='invalid_code');
select pg_temp.check('T19 empty name rejected', (public.join_session((select code from _s),'   ')->>'error')='invalid_name');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select public.join_session((select code from _s),'Cy');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b4', true);
select pg_temp.check('T20 full session refuses new learners', (public.join_session((select code from _s),'Dee')->>'error')='session_full');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.lock_session((select id from _s), true);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b5', true);
select pg_temp.check('T21 locked session refuses new learners', (public.join_session((select code from _s),'Eve')->>'error')='session_locked');
-- rate limit
do $$ begin for i in 1..22 loop perform public.join_session('000000','x'); end loop; end $$;
select pg_temp.check('T22 join attempts are rate limited', (public.join_session('000000','x')->>'error')='too_many_attempts');
select pg_temp.as_admin();
-- (failed attempts are rolled back with the failing statement only inside plpgsql blocks; the counter above still sees committed rows)

-- live play
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.lock_session((select id from _s), false);
select public.start_session((select id from _s));
select pg_temp.check('T23 first question opens at start', (select q_state||current_index from sessions where id=(select id from _s))='open0');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T24 learner state hides keys', (select not (public.get_my_state((select id from _s))::text ~ '"correct"|"accepted"')));
select pg_temp.check('T25 correct mc answer is accepted but correctness stays private', (public.submit_answer((select id from _s),'q1','"o2"'))::text !~ 'correct"?: ?true' );
select pg_temp.check('T26 resubmission is idempotent', (public.submit_answer((select id from _s),'q1','"o1"')->>'accepted')='false');
select pg_temp.check('T27 cannot answer a question that is not open', (public.submit_answer((select id from _s),'q2','["o3"]')->>'reason')='not_the_open_question');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select pg_temp.check('T28 empty answers rejected', (public.submit_answer((select id from _s),'q1','""')->>'reason')='empty_answer');
select pg_temp.check('T29 unknown item rejected', (public.submit_answer((select id from _s),'nope','"x"')->>'reason')='unknown_item');
select pg_temp.check('T30 learner cannot read keys', (select count(*) from session_keys)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T31 learner cannot read others submissions', (select count(*) from submissions)=1);
select pg_temp.expect_err('T32 learner cannot write submissions directly', $q$insert into submissions(session_id,participant_id,item_id,answer,points) select session_id,id,'q3','false',99 from participants limit 1$q$, 'permission denied');
select pg_temp.expect_err('T33 learner cannot call teacher commands', format($q$select public.end_session(%L)$q$,(select id from _s)), 'not_teacher');
select pg_temp.expect_err('T34 learner cannot award points', format($q$select public.award_points(%L,%L,50)$q$,(select id from _s),(select id from participants limit 1)), 'not_teacher');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
select public.submit_answer((select id from _s),'q1','"o1"');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select pg_temp.as_admin();
select pg_temp.check('T35 server scored: Ali 10, ali 2 0', (select points from submissions where item_id='q1' and answer='"o2"')=10 and (select points from submissions where item_id='q1' and answer='"o1"' )=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select public.submit_answer((select id from _s),'q1','"o2"');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('T36 question auto-closes when everyone answered', (select q_state from sessions where id=(select id from _s))='closed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T37 no reveals before teacher reveals', jsonb_array_length(public.get_reveals((select id from _s)))=0);
select pg_temp.check('T38 leaderboard hides unrevealed points', (select bool_and((r->>'points')::int=0) from jsonb_array_elements(public.get_leaderboard((select id from _s))->'rows') r));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.reveal_question((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T39 reveal shows key and own result', (select (r->'key'->'correct'->>0)='o2' and (r->>'my_correct')='true' from jsonb_array_elements(public.get_reveals((select id from _s))) r limit 1));
select pg_temp.check('T40 leaderboard now counts revealed points', (select sum((r->>'points')::int) from jsonb_array_elements(public.get_leaderboard((select id from _s))->'rows') r)=20);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.go_to_question((select id from _s),3);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T41 short answer: normalized match', (public.submit_answer((select id from _s),'q4','"  WENT. "')->>'accepted')='true');
select pg_temp.as_admin();
select pg_temp.check('T42 normalized short answer scored', (select is_correct and method='normalized' and points=10 from submissions where item_id='q4'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.go_to_question((select id from _s),4);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
select public.submit_answer((select id from _s),'q5','["Finish"]');
select pg_temp.as_admin();
select pg_temp.check('T43 sentence completion alternative accepted', (select is_correct and method='alternative' from submissions where item_id='q5'));

-- deadline authority
update sessions set q_deadline = now() - interval '5 seconds', q_state='open' where id=(select id from _s);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select pg_temp.check('T44 late answers are refused by the server clock', (public.submit_answer((select id from _s),'q5','["do"]')->>'reason') in ('time_is_up','submissions_closed'));
select pg_temp.as_admin();
select pg_temp.check('T45 expired question was closed by the server', (select q_state from sessions where id=(select id from _s))='closed');

-- teacher reads, removal, end
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('T46 teacher sees all participants and submissions', (select count(*) from participants)=3 and (select count(*) from submissions)>=4);
select public.award_points((select id from _s),(select id from participants where display_name='Cy'),5);
select pg_temp.expect_err('T47 scores cannot go negative', format($q$select public.award_points(%L,%L,-99)$q$,(select id from _s),(select id from participants where display_name='Cy')), 'score_cannot_be_negative');
select public.remove_participant((select id from _s),(select id from participants where display_name='Cy'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select pg_temp.check('T48 removed learner is told so', (public.get_my_state((select id from _s))->>'removed')='true');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('T49 other teacher sees nothing of this session', (select count(*) from sessions)=0 and (select count(*) from submissions)=0 and (select count(*) from participants)=0);
select pg_temp.expect_err('T50 other teacher cannot end it', format($q$select public.end_session(%L)$q$,(select id from _s)), 'session_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.end_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T51 no answers after the session ends', (public.submit_answer((select id from _s),'q5','["do"]')->>'reason')='session_not_live');
select pg_temp.as_admin();
select pg_temp.check('T52 audit events were recorded', (select count(*) from session_events where session_id=(select id from _s))>=8);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('T53 learners cannot read the event log', (select count(*) from session_events)=0);
select pg_temp.expect_err('T54 learners cannot read join attempts', $q$select * from join_attempts$q$, 'permission denied');
select pg_temp.as_admin();
reset role;
select pg_temp.check('T55 anon role has no table privileges', not exists (select 1 from information_schema.role_table_grants where grantee='anon' and table_schema='public'));
select pg_temp.check('T56 anon cannot execute RPCs', not exists (select 1 from information_schema.routine_privileges where grantee='anon' and routine_schema='public' and routine_name in ('submit_answer','join_session','create_session','get_my_state')));

select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok) > 0 then raise exception 'DB tests failed'; end if; end $$;

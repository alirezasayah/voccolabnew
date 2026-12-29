\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text); grant all on _res to public;
create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated','is_anonymous', anon)::text, false); set role authenticated; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$ begin insert into _res values (n, coalesce(c,false), i); end $$;
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin begin execute q; insert into _res values (n,false,'no error raised'); exception when others then insert into _res values (n, position(frag in sqlerrm)>0 or sqlstate=frag, sqlerrm); end; end $$;
insert into auth.users(id,is_anonymous) values
 ('00000000-0000-0000-0000-0000000000a1',false),('00000000-0000-0000-0000-0000000000a2',false),
 ('00000000-0000-0000-0000-0000000000e1',true),('00000000-0000-0000-0000-0000000000e2',true) on conflict do nothing;
create temp table _s(k text, id uuid, code text); grant all on _s to public;
create temp table _p(k text, u text, id uuid); grant all on _p to public;
create or replace function pg_temp.sid(k text) returns uuid language sql as $$ select id from _s where _s.k=$1 $$;
create or replace function pg_temp.pid(k text, u text) returns uuid language sql as $$ select id from _p where _p.k=$1 and _p.u=$2 $$;
create or replace function pg_temp.quiz(mode text) returns uuid language plpgsql as $$ declare a uuid; qs jsonb := '[]'; i int; begin
  for i in 1..5 loop qs := qs || jsonb_build_array(jsonb_build_object('id','q'||i,'type','mc','text','Q'||i,'pts',10,'expl','','opts','[{"id":"o1","t":"x"},{"id":"o2","t":"y"}]'::jsonb,'correct','["o2"]'::jsonb)); end loop;
  a := (public.save_activity(null,'answer_check','quiz', jsonb_build_object('title','Q','instr','go','mode','solo','set',jsonb_build_object('mode',mode,'timer',case when mode='free' then 0 else 30 end,'fb','teacher','lb',true,'bonus',0,'rew','[30,20,10]'::jsonb),'pm','{}'::jsonb,'cap','{}'::jsonb,'c',jsonb_build_object('qs',qs)), true)->>'activity_id')::uuid; return a; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into _s select 'f', s.id, s.join_code from public.create_session(pg_temp.quiz('free'), null,'','',false,10) s;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
insert into _p select 'f','c1',(public.join_session((select code from _s where k='f'),'Ana')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', true);
insert into _p select 'f','c2',(public.join_session((select code from _s where k='f'),'Ben')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_session(pg_temp.sid('f'));

-- avatars
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select public.set_avatar(pg_temp.sid('f'), '🦊');
select pg_temp.check('C01 learner chooses an avatar', (select avatar from participants where id = pg_temp.pid('f','c1'))='🦊');
select pg_temp.expect_err('C02 an avatar outside the list is refused', format($q$select public.set_avatar(%L, 'x')$q$, pg_temp.sid('f')), 'invalid_avatar');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('C03 leaderboard rows carry the avatar', (select (public.get_leaderboard(pg_temp.sid('f')) #>> '{rows,0,avatar}') is not null or (public.get_leaderboard(pg_temp.sid('f')) #>> '{rows,1,avatar}') is not null));

-- messages
select public.send_message(pg_temp.sid('f'), null, 'announce', 'Five minutes left');
select public.send_message(pg_temp.sid('f'), pg_temp.pid('f','c2'), 'corrective', 'Check the verb ending');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('C04 learner sees the class announcement only', jsonb_array_length(public.my_messages(pg_temp.sid('f')))=1 and (public.my_messages(pg_temp.sid('f')) #>> '{0,body}')='Five minutes left');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', true);
select pg_temp.check('C05 the addressed learner sees both, private flagged', jsonb_array_length(public.my_messages(pg_temp.sid('f')))=2 and (public.my_messages(pg_temp.sid('f')) #>> '{0,private}')='true');
select pg_temp.expect_err('C06 a learner cannot send messages', format($q$select public.send_message(%L, null, 'announce', 'hi')$q$, pg_temp.sid('f')), 'not_');
select pg_temp.check('C07 learner cannot read the messages table', (select count(*) from session_messages)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect_err('C08 another teacher cannot message this class', format($q$select public.send_message(%L, null, 'announce', 'hi')$q$, pg_temp.sid('f')), 'session_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_err('C09 empty messages are refused', format($q$select public.send_message(%L, null, 'custom', '   ')$q$, pg_temp.sid('f')), 'violates check');
select pg_temp.check('C10 teacher can read the sent messages', (select count(*) from session_messages)=2);
select pg_temp.expect_err('C11 no running timer in free mode', format($q$select public.adjust_timer(%L, 60)$q$, pg_temp.sid('f')), 'no_running_timer');

-- timer
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into _s select 't', s.id, s.join_code from public.create_session(pg_temp.quiz('timed'), null,'','',false,10) s;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select public.join_session((select code from _s where k='t'),'Ana2');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_session(pg_temp.sid('t'));
create temp table _d(a timestamptz, b timestamptz, c timestamptz); grant all on _d to public;
insert into _d(a) select q_deadline from sessions where id = pg_temp.sid('t');
select public.adjust_timer(pg_temp.sid('t'), 60);
update _d set b = (select q_deadline from sessions where id = pg_temp.sid('t'));
select pg_temp.check('C12 +60 seconds extends the deadline', (select extract(epoch from b - a) from _d) between 59 and 61);
select public.adjust_timer(pg_temp.sid('t'), -600);
update _d set c = (select q_deadline from sessions where id = pg_temp.sid('t'));
select pg_temp.check('C13 a big cut still leaves a few seconds', (select extract(epoch from c - now()) from _d) between 3 and 6);
select pg_temp.expect_err('C14 absurd adjustments are refused', format($q$select public.adjust_timer(%L, 99999)$q$, pg_temp.sid('t')), 'invalid_seconds');

-- progression: Ana answers all five correctly, Ben gets one wrong
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('C15 a fresh learner starts at level 1 with no badges', (public.my_progression()->>'level')='1' and jsonb_array_length(public.my_progression()->'badges')=0);
select public.submit_answer(pg_temp.sid('f'),'q'||i,'"o2"') from generate_series(1,5) i;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', true);
select public.submit_answer(pg_temp.sid('f'),'q1','"o1"');
select public.submit_answer(pg_temp.sid('f'),'q'||i,'"o2"') from generate_series(2,5) i;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.end_session(pg_temp.sid('f'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('C16 five correct: success, streak and perfect-round badges', (public.my_progression()->'badges') @> '["first_success","on_a_roll","unstoppable","perfect_round","first_challenge"]'::jsonb);
select pg_temp.check('C17 lifetime coins are counted from recorded points', (public.my_progression()->>'lifetime')::int > 0 and (public.my_progression()->>'correct')::int=5);
select pg_temp.check('C18 no team badge without a team', not ((public.my_progression()->'badges') ? 'team_player'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', true);
select pg_temp.check('C19 one mistake: no perfect round, streak of 4 gives On a Roll only', (public.my_progression()->'badges') @> '["on_a_roll"]'::jsonb and not ((public.my_progression()->'badges') ? 'perfect_round') and not ((public.my_progression()->'badges') ? 'unstoppable') and (public.my_progression()->>'wrong')::int=1);
select pg_temp.as_admin();
select pg_temp.expect_err('C20 progression needs a signed-in learner', 'select public.my_progression()', 'not_signed_in');

-- ranking privacy
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_ranking_visible(pg_temp.sid('f'), false);
select pg_temp.check('C21 teacher still sees the ranking after hiding it', (public.get_leaderboard(pg_temp.sid('f'))->>'visible')='true');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('C22 learners receive no ranking while it is hidden', (public.get_leaderboard(pg_temp.sid('f'))->>'visible')='false' and jsonb_array_length(public.get_leaderboard(pg_temp.sid('f'))->'rows')=0);
select pg_temp.expect_err('C23 a learner cannot change ranking visibility', format($q$select public.set_ranking_visible(%L, true)$q$, pg_temp.sid('f')), 'not_');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_ranking_visible(pg_temp.sid('f'), true);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('C24 showing it again restores the ranking for learners', (public.get_leaderboard(pg_temp.sid('f'))->>'visible')='true');
select pg_temp.check('C25 other settings are kept when toggling', (select settings #>> '{set,mode}' from sessions where id = pg_temp.sid('f')) = 'free');
select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

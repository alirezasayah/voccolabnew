\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text); grant all on _res to public;
create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated','is_anonymous', anon)::text, false); set role authenticated; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$ begin insert into _res values (n, coalesce(c,false), i); end $$;
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin begin execute q; insert into _res values (n,false,'no error raised'); exception when others then insert into _res values (n, position(frag in sqlerrm)>0 or sqlstate=frag, sqlerrm); end; end $$;
insert into auth.users(id,is_anonymous) values ('00000000-0000-0000-0000-00000000007a',false),('00000000-0000-0000-0000-00000000007b',true),('00000000-0000-0000-0000-00000000007c',true) on conflict do nothing;
create temp table _s(id uuid, code text); grant all on _s to public;
create temp table _p(u text, id uuid); grant all on _p to public;
select pg_temp.as_user('00000000-0000-0000-0000-00000000007a');
insert into _s select s.id, s.join_code from public.create_session((public.save_activity(null,'exchange_interview','interview', jsonb_build_object('title','IV','instr','Take turns','mode','pair','set','{}'::jsonb,
  'pm','{"pair":{"assign":"auto","random":true,"note":""}}'::jsonb,'cap','{}'::jsonb,
  'c','{"recip":true,"same":false,"setA":[{"id":"a1","t":"Q one"},{"id":"a2","t":"Q two"}],"setB":[{"id":"b1","t":"B one"}],"notes":true,"expr":""}'::jsonb), true)->>'activity_id')::uuid, null,'','',false,10) s;
create or replace function pg_temp.join(u text, nm text) returns void language plpgsql as $$
begin perform pg_temp.as_user(('00000000-0000-0000-0000-0000000000' || u)::uuid, true);
  insert into _p select u, (public.join_session((select code from _s), nm)->>'participant_id')::uuid; end $$;
select pg_temp.join('7b','Ana'); select pg_temp.join('7c','Ben');
select pg_temp.as_user('00000000-0000-0000-0000-00000000007a');
select public.start_session((select id from _s));
select public.set_groups((select id from _s), jsonb_build_array(jsonb_build_object('label','Pair 1','members', jsonb_build_array(
  jsonb_build_object('participant',(select id from _p where u='7b'),'role','A'), jsonb_build_object('participant',(select id from _p where u='7c'),'role','B')))));
create temp table _r(k text, v jsonb); grant all on _r to public;
create or replace function pg_temp.act(k text, u text, a text, arg jsonb default '{}') returns void language plpgsql as $$
begin perform pg_temp.as_user(('00000000-0000-0000-0000-0000000000' || u)::uuid, true);
  insert into _r select k, public.iv_act((select id from _s), a, arg); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000007b', true);
select pg_temp.check('IV1 a fresh pair starts at round 0, question 0', (public.iv_get((select id from _s))->'state'->>'phase')='run' and (public.iv_get((select id from _s))->'state'->>'qi')='0');
select pg_temp.expect_err('IV2 the answerer cannot move the asker on', format($q$select pg_temp.act('x','7c','next','{"round":0,"qi":0}')$q$), 'not_your_turn');
select pg_temp.act('n1','7b','next','{"round":0,"qi":0}');
select pg_temp.check('IV3 the asker moves to question 2', (select v->>'qi' from _r where k='n1')='1');
select pg_temp.act('n1b','7b','next','{"round":0,"qi":0}');
select pg_temp.check('IV4 a double tap on a stale screen does not skip a question', (select v->>'qi' from _r where k='n1b')='1');
select pg_temp.act('n2','7b','next','{"round":0,"qi":1}');
select pg_temp.check('IV5 after the last question of round 1 the pair reaches the switch screen', (select v->>'phase' from _r where k='n2')='switch');
select pg_temp.act('sw','7c','switch');
select pg_temp.check('IV6 switching starts round 2 at question 1', (select v->>'round' from _r where k='sw')='1' and (select v->>'qi' from _r where k='sw')='0' and (select v->>'phase' from _r where k='sw')='run');
select pg_temp.expect_err('IV7 in round 2 the first asker cannot move on', format($q$select pg_temp.act('x','7b','next','{"round":1,"qi":0}')$q$), 'not_your_turn');
select pg_temp.act('n3','7c','next','{"round":1,"qi":0}');
select pg_temp.check('IV8 finishing round 2 ends the interview', (select v->>'phase' from _r where k='n3')='done');
select pg_temp.act('note','7c','note','{"key":"1-0","text":"Likes tea"}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000007c', true);
select pg_temp.check('IV9 my notes come back to me', (public.iv_get((select id from _s))->'state'->'notes'->>'1-0')='Likes tea');
select pg_temp.as_user('00000000-0000-0000-0000-00000000007b', true);
select pg_temp.check('IV10 my partner cannot read my notes', (public.iv_get((select id from _s))->'state'->'notes') = '{}'::jsonb);
select pg_temp.expect_err('IV11 a bad note key is refused', format($q$select pg_temp.act('x','7b','note','{"key":"zz","text":"x"}')$q$), 'bad_note_key');
select pg_temp.check('IV12 learners cannot read the state table directly (no rows)', (select count(*) from public.iv_state)=0);
select pg_temp.as_user('00000000-0000-0000-0000-00000000007a');
select pg_temp.check('IV13 the teacher can read pair progress', (select count(*) from public.iv_state)=1);
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

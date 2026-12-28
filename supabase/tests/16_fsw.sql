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
 ('00000000-0000-0000-0000-0000000000e1',true),('00000000-0000-0000-0000-0000000000e2',true),('00000000-0000-0000-0000-0000000000e3',true),('00000000-0000-0000-0000-0000000000e4',true) on conflict do nothing;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _s(id uuid, code text, selfc text); grant all on _s to public;
create or replace function pg_temp.mk(conf text, reuse text) returns void language plpgsql as $$
begin insert into _s select s.id, s.join_code, conf from public.create_session(
  (public.save_activity(null,'exchange_interview','fsw', jsonb_build_object('title','FSW','instr','Mingle','mode','class','set','{}'::jsonb,'pm','{}'::jsonb,'cap','{}'::jsonb,
    'c', jsonb_build_object('confirm',conf,'reuse',reuse,'missions','[{"id":"m1","text":"has a pet","ask":"Do you have a pet?"},{"id":"m2","text":"likes tea","ask":""},{"id":"m3","text":"plays chess","ask":""}]'::jsonb)), true)->>'activity_id')::uuid, null,'','',false,10) s; end $$;
select pg_temp.mk('respondent','diff'); select pg_temp.mk('self','any');
create temp table _p(sess text, k text, id uuid); grant all on _p to public;
do $$ declare c record; u text; names text[] := array['e1','e2','e3','e4']; i int; sess text; begin
 for c in select * from _s loop
  for i in 1..4 loop
   perform set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||names[i],'role','authenticated','is_anonymous',true)::text, false);
   set local role authenticated;
   insert into _p values (c.selfc, names[i], (public.join_session(c.code,'L'||i)->>'participant_id')::uuid);
   reset role;
  end loop;
 end loop; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_session(id) from _s;
create or replace function pg_temp.sid(c text) returns uuid language sql as $$ select id from _s where selfc=c $$;
create or replace function pg_temp.pid(c text, k text) returns uuid language sql as $$ select id from _p where sess=c and k=$2 $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select public.fsw_record(pg_temp.sid('respondent'),'m1',pg_temp.pid('respondent','e2'));
select pg_temp.check('F01 finder asks a classmate to confirm', (select status from fsw_records where finder_id=pg_temp.pid('respondent','e1') and mission_id='m1')='pending');
select pg_temp.expect_err('F02 cannot record the same mission twice', format($q$select public.fsw_record(%L,'m1',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e3')), 'mission_already_handled');
select pg_temp.expect_err('F03 different person required for each mission', format($q$select public.fsw_record(%L,'m2',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e2')), 'classmate_already_used');
select pg_temp.expect_err('F04 cannot name yourself', format($q$select public.fsw_record(%L,'m2',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e1')), 'invalid_classmate');
select pg_temp.expect_err('F05 unknown mission refused', format($q$select public.fsw_record(%L,'zz',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e3')), 'unknown_mission');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3', true);
select pg_temp.check('F06 an uninvolved learner sees no records', (select count(*) from fsw_records)=0);
select pg_temp.as_admin();
create temp table _r as select id from fsw_records where finder_id = pg_temp.pid('respondent','e1') and mission_id='m1'; grant all on _r to public;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3', true);
select pg_temp.expect_err('F07 only the named classmate can answer', format($q$select public.fsw_answer(%L, true)$q$, (select id from _r)), 'not_allowed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', true);
select pg_temp.check('F08 the named classmate sees the request', (select count(*) from fsw_records)=1);
select public.fsw_answer((select id from _r), false);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('F09 a "no" sends the mission back to the finder', (select status from fsw_records where mission_id='m1')='rejected' and (select who_id from fsw_records where mission_id='m1') is null);
select pg_temp.expect_err('F10 the classmate who said no cannot be chosen again', format($q$select public.fsw_record(%L,'m1',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e2')), 'classmate_already_said_no');
select pg_temp.check('F11 finder tries someone else', public.fsw_record(pg_temp.sid('respondent'),'m1',pg_temp.pid('respondent','e3')) is not null);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3', true);
select public.fsw_answer((select id from _r), true);
select pg_temp.expect_err('F12 cannot answer twice', format($q$select public.fsw_answer(%L, true)$q$, (select id from _r)), 'not_pending');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', true);
select pg_temp.check('F13 confirmed', (select status from fsw_records where mission_id='m1')='confirmed');
select public.fsw_skip(pg_temp.sid('respondent'),'m2');
select pg_temp.check('F14 a mission can be skipped', (select status from fsw_records where mission_id='m2')='skipped');
select pg_temp.expect_err('F15 skipped mission cannot be recorded afterwards', format($q$select public.fsw_record(%L,'m2',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e4')), 'mission_already_handled');
-- self-reported session, same person allowed
select public.fsw_record(pg_temp.sid('self'),'m1',pg_temp.pid('self','e2'));
select pg_temp.check('F16 self-reported mission counts straight away', (select status from fsw_records where session_id=pg_temp.sid('self') and mission_id='m1')='recorded');
select pg_temp.check('F17 same person allowed when reuse = any', public.fsw_record(pg_temp.sid('self'),'m2',pg_temp.pid('self','e2')) is not null);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('F18 teacher sees every record', (select count(*) from fsw_records)=4);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('F19 another teacher sees nothing', (select count(*) from fsw_records)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.end_session(id) from _s;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e4', true);
select pg_temp.expect_err('F20 nothing after the session ends', format($q$select public.fsw_record(%L,'m3',%L)$q$, pg_temp.sid('respondent'), pg_temp.pid('respondent','e1')), 'session_not_live');

select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

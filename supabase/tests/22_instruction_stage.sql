\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text); grant all on _res to public;
create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated','is_anonymous', anon)::text, false); set role authenticated; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$ begin insert into _res values (n, coalesce(c,false), i); end $$;
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin begin execute q; insert into _res values (n,false,'no error raised'); exception when others then insert into _res values (n, position(frag in sqlerrm)>0 or sqlstate=frag, sqlerrm); end; end $$;
insert into auth.users(id,is_anonymous) values ('00000000-0000-0000-0000-0000000000a1',false),('00000000-0000-0000-0000-0000000000a2',true) on conflict do nothing;
create temp table _s(k text, id uuid); grant all on _s to public;
create or replace function pg_temp.mk(k text, pre boolean) returns void language plpgsql as $f$
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
  insert into _s select k, s.id from public.create_session((public.save_activity(null,'answer_check','quiz', jsonb_build_object('title',k,'instr','Go','mode','solo','pre',jsonb_build_object('inst',jsonb_build_object('on',pre)),
   'set',jsonb_build_object('mode','speed','timer',20,'fb','teacher','lb',true,'bonus',0,'rew','[30,20,10]'::jsonb),'pm','{}'::jsonb,'cap','{}'::jsonb,
   'c',jsonb_build_object('qs','[{"id":"q1","type":"tf","text":"x","pts":10,"tf":true}]'::jsonb)), true)->>'activity_id')::uuid, null,'','',false,10) s;
end $f$;
select pg_temp.mk('with', true); select pg_temp.mk('without', false);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_session((select id from _s where k='with')); select public.start_session((select id from _s where k='without'));
select pg_temp.as_admin();
select pg_temp.check('IS1 instruction stage keeps question 1 closed', (select q_state from sessions where id=(select id from _s where k='with'))='idle');
select pg_temp.check('IS2 stage is pre at slide 0', (select runtime->>'stage' from sessions where id=(select id from _s where k='with'))='pre' and (select runtime->>'pre_i' from sessions where id=(select id from _s where k='with'))='0');
select pg_temp.check('IS3 without cards question 1 opens as before', (select q_state from sessions where id=(select id from _s where k='without'))='open' and (select runtime->>'stage' from sessions where id=(select id from _s where k='without')) is null);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.go_to_question((select id from _s where k='with'), 0);
select public.set_runtime((select id from _s where k='with'), '{"stage":"act"}');
select pg_temp.as_admin();
select pg_temp.check('IS4 teacher can open question 1 and leave the stage', (select q_state from sessions where id=(select id from _s where k='with'))='open' and (select runtime->>'stage' from sessions where id=(select id from _s where k='with'))='act');
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

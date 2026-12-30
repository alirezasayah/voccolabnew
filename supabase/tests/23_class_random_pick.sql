\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text); grant all on _res to public;
create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated','is_anonymous', anon)::text, false); set role authenticated; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$ begin insert into _res values (n, coalesce(c,false), i); end $$;
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin begin execute q; insert into _res values (n,false,'no error raised'); exception when others then insert into _res values (n, position(frag in sqlerrm)>0 or sqlstate=frag, sqlerrm); end; end $$;
insert into auth.users(id,is_anonymous) values ('00000000-0000-0000-0000-0000000000e1',false),('00000000-0000-0000-0000-0000000000e2',true),('00000000-0000-0000-0000-0000000000e3',true) on conflict do nothing;

create temp table _s(k text, id uuid, code text); grant all on _s to public;
create temp table _p(u text, id uuid); grant all on _p to public;
create or replace function pg_temp.mk(k text, pick text, scoring boolean) returns void language plpgsql as $f$
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
  insert into _s select k, s.id, s.join_code from public.create_session((public.save_activity(null,'answer_check','quiz', jsonb_build_object('title',k,'instr','Go','mode','class',
   'set',jsonb_build_object('mode','timed','timer',0,'fb','teacher','lb',true,'bonus',0,'rew','[30,20,10]'::jsonb),'pm',jsonb_build_object('class',jsonb_build_object('pick',pick,'scoring',scoring,'share',true)),'cap','{}'::jsonb,
   'c',jsonb_build_object('qs','[{"id":"q1","type":"tf","text":"x","pts":10,"tf":true}]'::jsonb)), true)->>'activity_id')::uuid, null,'','',false,10) s;
end $f$;
create or replace function pg_temp.join(k text, u text, nm text) returns void language plpgsql as $$
begin perform pg_temp.as_user(('00000000-0000-0000-0000-0000000000' || u)::uuid, true);
  insert into _p select u, (public.join_session((select code from _s where _s.k=$1), nm)->>'participant_id')::uuid; end $$;
select pg_temp.mk('rnd','random',true);
select pg_temp.join('rnd','e2','Ana'); select pg_temp.join('rnd','e3','Ben');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select public.start_session((select id from _s where k='rnd'));
select pg_temp.as_admin();
select pg_temp.check('CP1 random pick chooses a joined learner when the question opens', (select runtime->>'spot' from sessions where id=(select id from _s where k='rnd')) in (select id::text from _p));
create temp table _r(who text, res jsonb); grant all on _r to public;
create or replace function pg_temp.ans(u text) returns void language plpgsql as $$
begin perform pg_temp.as_user(('00000000-0000-0000-0000-0000000000' || u)::uuid, true);
  insert into _r select u, public.submit_answer((select id from _s where k='rnd'), 'q1', 'true'::jsonb); end $$;
select pg_temp.as_admin();
create temp table _spot(u text); grant all on _spot to public;
insert into _spot select p.u from _p p where p.id::text = (select runtime->>'spot' from sessions where id=(select id from _s where k='rnd'));
select pg_temp.ans(case when (select u from _spot)='e2' then 'e3' else 'e2' end);
select pg_temp.as_admin();
select pg_temp.check('CP2 a learner who was not chosen cannot answer', (select res->>'reason' from _r)='not_the_chosen_learner', (select res::text from _r));
select pg_temp.ans((select u from _spot));
select pg_temp.as_admin();
select pg_temp.check('CP3 the chosen learner can answer', (select (res->>'accepted')::boolean from _r where who=(select u from _spot)));
select pg_temp.mk('all','all',true); select pg_temp.join('all','e2','Ana');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select public.start_session((select id from _s where k='all'));
select pg_temp.as_admin();
select pg_temp.check('CP4 whole-class pick leaves nobody chosen', (select runtime->>'spot' from sessions where id=(select id from _s where k='all')) is null);
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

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
 ('00000000-0000-0000-0000-0000000000b1',true),('00000000-0000-0000-0000-0000000000b2',true),('00000000-0000-0000-0000-0000000000b3',true) on conflict do nothing;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _s(id uuid, code text); grant all on _s to public;
insert into _s select s.id, s.join_code from public.create_session(
  (public.save_activity(null,'exchange_interview','roleplay', jsonb_build_object('title','Cafe','instr','Act','mode','pair','set','{}'::jsonb,'pm','{}'::jsonb,'cap','{}'::jsonb,
    'c', jsonb_build_object('scenario','A busy cafe.','objective','Order lunch.','timer',5,'reflect',true,
      'roles','[{"name":"Customer","goal":"Order a salad.","priv":"SECRETALLERGY nuts","expr":"I would like..."},{"name":"Waiter","goal":"Sell the special.","priv":"SECRETSOLDOUT soup","expr":"Would you like..."}]'::jsonb,
      'stages','[{"id":"s1","prompt":"Greet"},{"id":"s2","prompt":"Order"},{"id":"s3","prompt":"Pay"}]'::jsonb)), true)->>'activity_id')::uuid, null,'','',false,10) s;
select pg_temp.as_admin();
select pg_temp.check('R00 snapshot has role names but no private cards', (select snapshot::text from sessions where id=(select id from _s)) !~ 'SECRET|salad|special|would like' and (select snapshot #>> '{c,roles,0,name}' from sessions where id=(select id from _s))='Customer');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
create temp table _p(k text, id uuid); grant all on _p to public;
insert into _p select 'b1', (public.join_session((select code from _s),'Ana')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
insert into _p select 'b2', (public.join_session((select code from _s),'Ben')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
insert into _p select 'b3', (public.join_session((select code from _s),'Cy')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_groups((select id from _s), format('[{"label":"Pair 1","members":[{"participant":"%s","role":"A"},{"participant":"%s","role":"B"}]}]', (select id from _p where k='b1'), (select id from _p where k='b2'))::jsonb);
select public.start_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.check('R01 role A gets only its own cards', (public.rp_my_card((select id from _s)) #>> '{card,priv}') ~ 'SECRETALLERGY' and public.rp_my_card((select id from _s))::text !~ 'SECRETSOLDOUT');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
select pg_temp.check('R02 role B gets only its own cards', (public.rp_my_card((select id from _s)) #>> '{card,priv}') ~ 'SECRETSOLDOUT' and public.rp_my_card((select id from _s))::text !~ 'SECRETALLERGY');
select pg_temp.check('R03 learners cannot read session_keys', (select count(*) from session_keys)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3', true);
select pg_temp.check('R04 unpaired learner has no role yet', (public.rp_my_card((select id from _s))->>'role') is null);
select pg_temp.expect_err('R05 unpaired learner cannot start', format($q$select public.rp_start(%L)$q$, (select id from _s)), 'no_partner_yet');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', true);
select public.rp_start((select id from _s));
select pg_temp.check('R06 scene starts at stage 0 with a 5 minute deadline', (select stage from rp_progress)=0 and (select deadline from rp_progress) between now() + interval '299 seconds' and now() + interval '301 seconds');
select public.rp_next_stage((select id from _s)); select public.rp_next_stage((select id from _s));
select pg_temp.check('R07 advances through the stages', (select stage from rp_progress)=2);
select pg_temp.expect_err('R08 cannot go past the last stage', format($q$select public.rp_next_stage(%L)$q$, (select id from _s)), 'cannot_advance');
select public.rp_finish((select id from _s));
select pg_temp.check('R09 finishing goes to the reflection step when it is enabled', (select step from rp_progress)='reflect');
select pg_temp.expect_err('R10 reflection limited to 600 characters', format($q$select public.rp_submit_reflection(%L, repeat('x',601))$q$, (select id from _s)), 'invalid_reflection');
select public.rp_submit_reflection((select id from _s), '  We agreed on a salad.  ');
select pg_temp.check('R11 reflection saved and role-play done', (select step from rp_progress)='done' and (select reflection from rp_progress)='We agreed on a salad.');
select pg_temp.expect_err('R12 cannot finish twice', format($q$select public.rp_finish(%L)$q$, (select id from _s)), 'not_in_scene');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
select pg_temp.check('R13 partner cannot read the other learner''s progress or reflection', (select count(*) from rp_progress)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('R14 teacher sees progress', (select count(*) from rp_progress)=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('R15 other teacher sees nothing', (select count(*) from rp_progress)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.end_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', true);
select pg_temp.expect_err('R16 nothing after the session ends', format($q$select public.rp_start(%L)$q$, (select id from _s)), 'session_not_live');

select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

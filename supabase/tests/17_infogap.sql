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
 ('00000000-0000-0000-0000-0000000000f1',true),('00000000-0000-0000-0000-0000000000f2',true),('00000000-0000-0000-0000-0000000000f3',true) on conflict do nothing;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _s(id uuid, code text); grant all on _s to public;
insert into _s select s.id, s.join_code from public.create_session(
  (public.save_activity(null,'exchange_interview','infogap', jsonb_build_object('title','Trip','instr','Ask','mode','pair','set','{}'::jsonb,'pm','{}'::jsonb,'cap','{}'::jsonb,
    'c', jsonb_build_object('task','Plan the trip','maxTries',2,'rA','Traveller','rB','Agent','expr','',
      'fields','[{"id":"f1","label":"City","value":"Paris","owner":"A","at":"auto","alts":"","cs":false,"pt":true},
                 {"id":"f2","label":"Day","value":"Friday","owner":"B","at":"auto","alts":"Fri","cs":false,"pt":true},
                 {"id":"f3","label":"Hotel","value":"Grand Hotel","owner":"B","at":"auto","alts":"","cs":false,"pt":true}]'::jsonb)), true)->>'activity_id')::uuid, null,'','',false,10) s;
select pg_temp.check('G00 information gap session can be created', (select count(*) from _s)=1);
select pg_temp.as_admin();
select pg_temp.check('G01 correct values are not in the session snapshot', (select snapshot::text from sessions where id=(select id from _s)) !~ 'Paris|Friday|Grand Hotel');
select pg_temp.check('G02 they are held in session_keys', (select count(*) from session_keys where session_id=(select id from _s) and key->>'owner' in ('A','B'))=3);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1', true);
create temp table _p(k text, id uuid); grant all on _p to public;
insert into _p select 'f1', (public.join_session((select code from _s),'Ana')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2', true);
insert into _p select 'f2', (public.join_session((select code from _s),'Ben')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3', true);
insert into _p select 'f3', (public.join_session((select code from _s),'Cy')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_groups((select id from _s), format('[{"label":"Pair 1","members":[{"participant":"%s","role":"A"},{"participant":"%s","role":"B"}]}]', (select id from _p where k='f1'), (select id from _p where k='f2'))::jsonb);
select public.start_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1', true);
select pg_temp.check('G03 role A sees only its own value', (select public.ig_my_card((select id from _s)) #>> '{own,0,value}')='Paris' and jsonb_array_length(public.ig_my_card((select id from _s))->'own')=1);
select pg_temp.check('G04 role A card never contains the partner''s values', public.ig_my_card((select id from _s))::text !~ 'Friday|Grand Hotel');
select pg_temp.check('G05 learner cannot read session_keys directly', (select count(*) from session_keys)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2', true);
select pg_temp.check('G06 role B sees its own two values and not A''s', jsonb_array_length(public.ig_my_card((select id from _s))->'own')=2 and public.ig_my_card((select id from _s))::text !~ 'Paris');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3', true);
select pg_temp.check('G07 an unpaired learner has no card yet', (public.ig_my_card((select id from _s))->>'role') is null);
select pg_temp.expect_err('G08 an unpaired learner cannot check', format($q$select public.ig_check(%L,'{}')$q$, (select id from _s)), 'no_partner_yet');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1', true);
select pg_temp.check('G09 wrong and missing answers are marked', (select public.ig_check((select id from _s), '{"f2":"Monday"}') #>> '{result,fs,f2}')='bad');
select pg_temp.check('G10 missing field flagged', (select public.ig_my_card((select id from _s)) #>> '{result,fs,f3}')='miss');
select pg_temp.check('G11 a wrong answer does not reveal the key', public.ig_my_card((select id from _s))::text !~ 'Friday' );
select public.ig_check((select id from _s), '{"f2":"fri","f3":"x"}');
select pg_temp.check('G12 alternative spelling accepted (1 of 2 right)', (select ok from ig_results where participant_id=(select id from _p where k='f1'))=1);
select pg_temp.check('G13 attempts used up: locked and the missing answers revealed', (select public.ig_my_card((select id from _s)) #>> '{result,locked}')='true' and public.ig_my_card((select id from _s))::text ~ 'Grand Hotel');
select pg_temp.expect_err('G14 no more checks after locking', format($q$select public.ig_check(%L,'{"f2":"Friday","f3":"Grand Hotel"}')$q$, (select id from _s)), 'already_finished');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2', true);
select public.ig_check((select id from _s), '{"f1":"  PARIS "}');
select pg_temp.check('G15 case and spacing ignored, all correct = done', (select public.ig_my_card((select id from _s)) #>> '{result,done}')='true');
select pg_temp.check('G16 the other partner''s results are private', (select count(*) from ig_results)=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('G17 teacher sees both results', (select count(*) from ig_results)=2);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('G18 another teacher sees none', (select count(*) from ig_results)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.end_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2', true);
select pg_temp.check('G19 teacher snapshot still hides values from learners after the session', (select snapshot::text from sessions where id=(select id from _s)) !~ 'Paris');

select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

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
 ('00000000-0000-0000-0000-0000000000d1',true),('00000000-0000-0000-0000-0000000000d2',true),('00000000-0000-0000-0000-0000000000d3',true) on conflict do nothing;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _s(id uuid, code text); grant all on _s to public;
insert into _s select s.id, s.join_code from public.create_session(
  (public.save_activity(null,'exchange_interview','questionnaire', jsonb_build_object('title','Survey','instr','Ask','mode','class','set','{}'::jsonb,'pm','{}'::jsonb,'cap','{}'::jsonb,
    'c', jsonb_build_object('resp',2,'auto',false,'qs','[
      {"id":"n1","text":"Wake up time?","type":"text","opts":""},{"id":"n2","text":"Breakfast?","type":"yesno","opts":""},
      {"id":"n3","text":"Travel","type":"choice","opts":"Bus, Car, Walk"},{"id":"n4","text":"Sleep hours","type":"number","opts":""},
      {"id":"n5","text":"Hobbies","type":"multi","opts":"Music, Sport, Art"}]'::jsonb)), true)->>'activity_id')::uuid, null,'','',false,10) s;
select pg_temp.check('Q00 questionnaire session can be created', (select count(*) from _s)=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', true);
create temp table _p(k text, id uuid); grant all on _p to public;
insert into _p select 'd1', (public.join_session((select code from _s),'Ana')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2', true);
insert into _p select 'd2', (public.join_session((select code from _s),'Ben')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3', true);
insert into _p select 'd3', (public.join_session((select code from _s),'Cy')->>'participant_id')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', true);
select pg_temp.expect_err('Q01 cannot save before the session is live', format($q$select public.survey_save_row(%L, %L, '{"n1":"7"}')$q$, (select id from _s), (select id from _p where k='d2')), 'session_not_live');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', true);
select pg_temp.check('Q02 learner records answers about a classmate', public.survey_save_row((select id from _s), (select id from _p where k='d2'), '{"n1":"7:00","n2":"yes","n3":"Bus","n4":"7.5","n5":["Music","Art"]}') is not null);
select public.survey_save_row((select id from _s), (select id from _p where k='d2'), '{"n1":"6:30"}');
select pg_temp.check('Q03 saving again updates the same row', (select count(*) from survey_rows)=1 and (select answers->>'n1' from survey_rows)='6:30');
select pg_temp.expect_err('Q04 cannot survey yourself', format($q$select public.survey_save_row(%L, %L, '{}')$q$, (select id from _s), (select id from _p where k='d1')), 'invalid_respondent');
select pg_temp.expect_err('Q05 yes/no must be yes or no', format($q$select public.survey_save_row(%L, %L, '{"n2":"maybe"}')$q$, (select id from _s), (select id from _p where k='d3')), 'invalid_answer');
select pg_temp.expect_err('Q06 choice must be one of the options', format($q$select public.survey_save_row(%L, %L, '{"n3":"Plane"}')$q$, (select id from _s), (select id from _p where k='d3')), 'invalid_answer');
select pg_temp.expect_err('Q07 number must be numeric', format($q$select public.survey_save_row(%L, %L, '{"n4":"lots"}')$q$, (select id from _s), (select id from _p where k='d3')), 'invalid_answer');
select pg_temp.expect_err('Q08 multi choice must be a list of options', format($q$select public.survey_save_row(%L, %L, '{"n5":["Chess"]}')$q$, (select id from _s), (select id from _p where k='d3')), 'invalid_answer');
select pg_temp.expect_err('Q09 unknown question refused', format($q$select public.survey_save_row(%L, %L, '{"zz":"a"}')$q$, (select id from _s), (select id from _p where k='d3')), 'unknown_question');
select pg_temp.check('Q10 second classmate fits within the 2 respondents limit', public.survey_save_row((select id from _s), (select id from _p where k='d3'), '{"n2":"no"}') is not null);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2', true);
select public.survey_save_row((select id from _s), (select id from _p where k='d1'), '{"n2":"no"}');
select pg_temp.check('Q11 a learner sees only their own rows', (select count(*) from survey_rows)=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', true);
select pg_temp.as_admin();
-- a 3rd respondent is impossible with 3 learners (self excluded); use the limit with a lowered snapshot value
update sessions set snapshot = jsonb_set(snapshot,'{c,resp}','1') where id=(select id from _s);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3', true);
select public.survey_save_row((select id from _s), (select id from _p where k='d1'), '{"n2":"no"}');
select pg_temp.expect_err('Q12 respondent limit enforced', format($q$select public.survey_save_row(%L, %L, '{}')$q$, (select id from _s), (select id from _p where k='d2')), 'too_many_respondents');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('Q13 teacher reads every row', (select count(*) from survey_rows)=4);
select pg_temp.expect_err('Q14 teacher is not a participant and cannot record', format($q$select public.survey_save_row(%L, %L, '{}')$q$, (select id from _s), (select id from _p where k='d1')), 'not_in_session');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('Q15 another teacher sees nothing', (select count(*) from survey_rows)=0);
select pg_temp.as_admin();
create temp table _r as select id, surveyor_id from survey_rows; grant all on _r to public;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', true);
select pg_temp.expect_err('Q16 cannot delete someone else''s row', format($q$select public.survey_delete_row(%L)$q$, (select id from _r where surveyor_id <> (select id from _p where k='d1') limit 1)), 'not_allowed');
select public.survey_delete_row((select id from _r where surveyor_id = (select id from _p where k='d1') limit 1));
select pg_temp.check('Q17 own row deleted (one of two remains)', (select count(*) from survey_rows)=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.end_session((select id from _s));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3', true);
select pg_temp.expect_err('Q18 nothing can be saved after the session ends', format($q$select public.survey_save_row(%L, %L, '{"n1":"x"}')$q$, (select id from _s), (select id from _p where k='d1')), 'session_not_live');

select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

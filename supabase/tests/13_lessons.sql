-- Lesson persistence tests (migration 0007). Each check records into _res and the block fails if any check is false.
\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text); grant all on _res to public;
create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', anon)::text, false); set role authenticated; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$ begin insert into _res values (n, coalesce(c,false), i); end $$;
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin begin execute q; insert into _res values (n, false, 'no error raised');
 exception when others then insert into _res values (n, position(frag in sqlerrm) > 0 or sqlstate = frag, sqlerrm); end; end $$;
insert into auth.users(id,email,is_anonymous) values ('00000000-0000-0000-0000-0000000000f1','l1@x.test',false),('00000000-0000-0000-0000-0000000000f2','l2@x.test',false),('00000000-0000-0000-0000-0000000000f3',null,true);
select pg_temp.as_admin();
do $$ begin perform 1; end $$;
\set good '{"schemaVersion":1,"stages":[{"id":"ST1","minutes":5,"sourceStepIds":["S1"]},{"id":"ST2","minutes":3,"sourceStepIds":["S2"]}],"traceability":[]}'
select id as t1 from public.profiles where id='00000000-0000-0000-0000-0000000000f1' \gset
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.save_lesson(null,'Lesson one','src',:'good'::jsonb,'{"overall":"passed"}'::jsonb,'1.0.0+x','rule_based_baseline') as l1 \gset
select pg_temp.check('save returns id', :'l1' is not null);
select pg_temp.expect_err('invalid structure rejected', $q$select public.save_lesson(null,'x','',$j${"schemaVersion":2,"stages":[]}$j$::jsonb,null,'','manual')$q$, 'invalid_lesson');
select pg_temp.expect_err('duplicate stage id rejected', $q$select public.save_lesson(null,'x','',$j${"schemaVersion":1,"stages":[{"id":"A","minutes":1,"sourceStepIds":[]},{"id":"A","minutes":1,"sourceStepIds":[]}],"traceability":[]}$j$::jsonb,null,'','manual')$q$, 'invalid_lesson');
select pg_temp.expect_err('approve unaudited blocked', format($q$select public.set_lesson_status(%L,'approved')$q$, (select public.save_lesson(null,'U','',:'good'::jsonb,null,'','manual'))), 'cannot_approve');
select public.set_lesson_status(:'l1','approved');
select pg_temp.check('approved after passed audit', (select status from public.lessons where id=:'l1')='approved');
select public.save_lesson(:'l1','Lesson one v2','src',:'good'::jsonb,'{"overall":"failed"}'::jsonb,'1.0.0+x','manual');
select pg_temp.check('editing sends approved lesson back to draft and bumps version', (select status='draft' and version=2 from public.lessons where id=:'l1'));
select pg_temp.expect_err('failed audit cannot be approved', format($q$select public.set_lesson_status(%L,'approved')$q$, :'l1'), 'cannot_approve_failed');
select pg_temp.expect_err('draft lesson cannot start a run', format($q$select public.start_lesson_run(%L)$q$, :'l1'), 'lesson_not_approved');
select public.save_lesson(:'l1','Lesson one v3','src',:'good'::jsonb,'{"overall":"needs_review"}'::jsonb,'1.0.0+x','manual');
select public.set_lesson_status(:'l1','approved');
select public.start_lesson_run(:'l1') as r1 \gset
select public.record_lesson_stage(:'r1','ST1','done');
select pg_temp.check('stage progress recorded', (select stage_progress->>'ST1' from public.lesson_runs where id=:'r1')='done');
select pg_temp.expect_err('unknown stage rejected', format($q$select public.record_lesson_stage(%L,'NOPE','done')$q$, :'r1'), 'unknown_stage');
select pg_temp.expect_err('bad state rejected', format($q$select public.record_lesson_stage(%L,'ST1','whatever')$q$, :'r1'), 'invalid_state');
select public.duplicate_lesson(:'l1') as d1 \gset
select pg_temp.check('duplicate is an independent draft', (select status='draft' and title like '%(copy)' from public.lessons where id=:'d1'));
select pg_temp.expect_err('no direct insert', $q$insert into public.lessons(owner_id,title,structure) values (auth.uid(),'x','{}')$q$, '42501');
select pg_temp.expect_err('no direct update', format($q$update public.lessons set status='approved' where id=%L$q$, :'l1'), '42501');
-- another teacher: sees and touches nothing
select pg_temp.as_admin(); select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.check('other teacher sees no lessons', (select count(*) from public.lessons)=0);
select pg_temp.check('other teacher sees no runs', (select count(*) from public.lesson_runs)=0);
select pg_temp.expect_err('other teacher cannot edit', format($q$select public.save_lesson(%L,'hack','',%L::jsonb,null,'','manual')$q$, :'l1', :'good'), 'lesson_not_found');
select pg_temp.expect_err('other teacher cannot approve', format($q$select public.set_lesson_status(%L,'archived')$q$, :'l1'), 'lesson_not_found');
select pg_temp.expect_err('other teacher cannot record progress', format($q$select public.record_lesson_stage(%L,'ST2','done')$q$, :'r1'), 'run_not_found');
delete from public.lessons where id=:'l1';
select pg_temp.as_admin();
select pg_temp.check('lesson still exists after foreign delete', (select count(*) from public.lessons where id=:'l1')=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
-- anonymous learner: no access
select pg_temp.as_admin(); select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3', true);
select pg_temp.expect_err('learner cannot save lessons', format($q$select public.save_lesson(null,'x','',%L::jsonb,null,'','manual')$q$, :'good'), 'not_teacher');
select pg_temp.check('learner sees no lessons', (select count(*) from public.lessons)=0);
select pg_temp.as_admin();
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.end_lesson_run(:'r1','completed');
select pg_temp.expect_err('ended run is final', format($q$select public.end_lesson_run(%L,'abandoned')$q$, :'r1'), 'run_not_found');
select pg_temp.as_admin();
select 'lessons: ' || count(*) filter (where ok) || ' passed, ' || count(*) filter (where not ok) || ' failed of ' || count(*) as summary from _res;
select name, info from _res where not ok;
do $$ begin if exists (select 1 from _res where not ok) then raise exception 'LESSON TESTS FAILED'; end if; end $$;
\echo LESSONS OK

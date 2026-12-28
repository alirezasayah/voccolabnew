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
 ('00000000-0000-0000-0000-0000000000c1',true),('00000000-0000-0000-0000-0000000000c2',true),('00000000-0000-0000-0000-0000000000c3',true),('00000000-0000-0000-0000-0000000000c4',true) on conflict do nothing;

create or replace function pg_temp.quiz(m text, extra jsonb default '{}') returns jsonb language sql as $$
 select jsonb_build_object('title','Q','instr','go','mode','solo','set', jsonb_build_object('mode',m,'timer',20,'fb','auto','lb',true,'bonus',0,'rew','[30,20,10]'::jsonb),
  'pm','{}'::jsonb,'cap','{}'::jsonb,'c', jsonb_build_object('qs','[{"id":"a","type":"tf","text":"x","pts":10,"expl":"e","tf":true},{"id":"b","type":"tf","text":"y","pts":10,"expl":"e","tf":false}]'::jsonb)) || extra $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _a(m text, id uuid); grant all on _a to public;
insert into _a select 'speed', (public.save_activity(null,'answer_check','quiz',pg_temp.quiz('speed'),true)->>'activity_id')::uuid;
insert into _a select 'first3', (public.save_activity(null,'answer_check','quiz',pg_temp.quiz('first3'),true)->>'activity_id')::uuid;
insert into _a select 'free', (public.save_activity(null,'answer_check','quiz',pg_temp.quiz('free'),true)->>'activity_id')::uuid;
insert into _a select 'class', (public.save_activity(null,'answer_check','quiz',pg_temp.quiz('timed','{"mode":"class","pm":{"class":{"pick":"teacher","scoring":true}}}'),true)->>'activity_id')::uuid;
create temp table _s(m text, id uuid, code text); grant all on _s to public;
insert into _s select a.m, s.id, s.join_code from _a a, lateral public.create_session(a.id,null,'','',false,10) s;
select pg_temp.check('M00 four sessions with distinct codes', (select count(distinct code) from _s)=4);
select pg_temp.as_admin();
-- join four learners into every session
do $$ declare s record; u uuid; i int; begin
 for s in select * from _s loop for i in 1..4 loop
   u := ('00000000-0000-0000-0000-0000000000c'||i)::uuid;
   perform set_config('request.jwt.claims', json_build_object('sub',u,'is_anonymous',true)::text,false); set role authenticated;
   perform public.join_session(s.code, 'L'||i); reset role;
 end loop; end loop; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_session(id) from _s;
select pg_temp.as_admin();

-- speed: only the first correct learner scores, and the question closes
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.submit_answer((select id from _s where m='speed'),'a','false');   -- wrong
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
select public.submit_answer((select id from _s where m='speed'),'a','true');    -- winner
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', true);
select pg_temp.check('M01 speed: late correct answer is refused after round closed', (public.submit_answer((select id from _s where m='speed'),'a','true')->>'reason')='submissions_closed');
select pg_temp.as_admin();
select pg_temp.check('M02 speed: wrong answer scores 0, winner gets question points', (select sum(points) from submissions where session_id=(select id from _s where m='speed'))=10 and (select count(*) from submissions where session_id=(select id from _s where m='speed') and points=10)=1);
select pg_temp.check('M03 speed: round auto-closed and revealed (fb=auto)', (select q_state from sessions where id=(select id from _s where m='speed'))='revealed');

-- first3: 30/20/10 by place, fourth gets nothing
do $$ declare i int; u uuid; r jsonb; begin for i in 1..4 loop
  u := ('00000000-0000-0000-0000-0000000000c'||i)::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub',u,'is_anonymous',true)::text,false); set role authenticated;
  r := public.submit_answer((select id from _s where m='first3'),'a','true'); reset role;
end loop; end $$;
select pg_temp.check('M04 first3 rewards 30/20/10 then 0', (select array_agg(points order by submitted_at, id) from submissions where session_id=(select id from _s where m='first3'))::text in ('{30,20,10,0}') or (select sum(points) from submissions where session_id=(select id from _s where m='first3'))=60);

-- free: self-paced, in order, instant feedback
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('M05 free: cannot skip ahead', (public.submit_answer((select id from _s where m='free'),'b','false')->>'reason')='not_your_current_item');
select pg_temp.check('M06 free: instant feedback with explanation', (public.submit_answer((select id from _s where m='free'),'a','true')->>'explanation')='e');
select pg_temp.check('M07 free: next item accepted', (public.submit_answer((select id from _s where m='free'),'b','false')->>'correct')='true');

-- class spotlight: only the chosen learner can answer
select pg_temp.check('M08 class: unselected learner cannot answer', (public.submit_answer((select id from _s where m='class'),'a','true')->>'reason')='not_the_chosen_learner');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_spotlight((select id from _s where m='class'), (select id from participants where session_id=(select id from _s where m='class') and display_name='L2'));
select pg_temp.expect_err('M09 spotlight must be a real participant', format($q$select public.set_spotlight(%L,%L)$q$,(select id from _s where m='class'),gen_random_uuid()), 'participant_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
select pg_temp.check('M10 class: chosen learner answers', (public.submit_answer((select id from _s where m='class'),'a','true')->>'accepted')='true');

-- groups
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_err('M11 solo sessions have no groups', format($q$select public.set_groups(%L,'[]')$q$,(select id from _s where m='speed')), 'mode_has_no_groups');
create temp table _g(id uuid); grant all on _g to public;
select pg_temp.as_admin();
update sessions set mode='pair' where id=(select id from _s where m='free');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_groups((select id from _s where m='free'), (select jsonb_build_array(
   jsonb_build_object('label','Pair 1','members', jsonb_build_array(jsonb_build_object('participant',(select id from participants where display_name='L1' and session_id=(select id from _s where m='free')),'role','A'),jsonb_build_object('participant',(select id from participants where display_name='L2' and session_id=(select id from _s where m='free')),'role','B'))))));
select pg_temp.check('M12 pair plan stored', (select count(*) from group_members)=2);
select pg_temp.expect_err('M13 a learner cannot be in two groups', format($q$select public.set_groups(%L, %L::jsonb)$q$, (select id from _s where m='free'),
   (select jsonb_build_array(jsonb_build_object('members', jsonb_build_array(jsonb_build_object('participant',id),jsonb_build_object('participant',id))))::text from participants where display_name='L1' and session_id=(select id from _s where m='free'))), 'participant_in_two_groups');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('M14 learner sees only their own pair', (select count(*) from groups)=1 and (select count(*) from group_members)=2);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', true);
select pg_temp.check('M15 unpaired learner sees no groups', (select count(*) from groups)=0 and (select count(*) from group_members)=0);

-- whole-class runtime + hands
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_runtime((select id from _s where m='free'), '{"cls":{"qi":1,"cur":null}}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.raise_hand((select id from _s where m='free'),'ans');
select pg_temp.check('M16 hand is recorded', jsonb_array_length((select runtime->'hands' from sessions where id=(select id from _s where m='free')))=1);
select public.raise_hand((select id from _s where m='free'),'ans');
select pg_temp.check('M17 second tap cancels the hand', jsonb_array_length((select runtime->'hands' from sessions where id=(select id from _s where m='free')))=0);
select pg_temp.expect_err('M18 learner cannot set runtime', format($q$select public.set_runtime(%L,'{"x":1}')$q$,(select id from _s where m='free')), 'not_teacher');

-- board
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('M19 teacher can add board item', public.board_add_item((select id from _s where m='free'),'Teacher idea') is not null);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
create temp table _bi(id uuid); grant all on _bi to public;
insert into _bi select public.board_add_item((select id from _s where m='free'),'My idea');
select pg_temp.check('M20 learner adds idea; everyone in session sees both', (select count(*) from board_items)=2);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
select pg_temp.expect_err('M21 learner cannot edit someone else''s idea', format($q$select public.board_edit_item(%L,'hacked')$q$,(select id from _bi)), 'not_allowed');
select pg_temp.expect_err('M22 learner cannot delete by default', format($q$select public.board_delete_item(%L)$q$,(select id from _bi)), 'not_allowed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.board_edit_item((select id from _bi),'My better idea');
select pg_temp.check('M23 author edits own idea', (select body from board_items where id=(select id from _bi))='My better idea');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('M24 other teacher sees no board items', (select count(*) from board_items)=0);
select pg_temp.expect_err('M25 clients cannot insert board items directly', $q$insert into board_items(session_id,body) values (gen_random_uuid(),'x')$q$, 'permission denied');

-- formats that are not implemented are refused instead of faked
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table _x(id uuid); grant all on _x to public;
insert into _x select (public.save_activity(null,'exchange_interview','roleplay','{"title":"RP","instr":"go"}'::jsonb,true)->>'activity_id')::uuid;
select pg_temp.expect_err('M26 unimplemented format cannot be launched', format($q$select public.create_session(%L)$q$,(select id from _x)), 'format_not_available_yet');
insert into _x select (public.save_activity(null,'exchange_interview','interview','{"title":"IV","instr":"go","mode":"class","c":{"cls":{"fmt":"teacher"}}}'::jsonb,true)->>'activity_id')::uuid;
select pg_temp.check('M27 whole-class interview can be launched', (select join_code is not null from public.create_session((select id from _x offset 1 limit 1))));
select pg_temp.expect_err('M28 invalid family/format pair rejected by constraint', $q$select public.save_activity(null,'answer_check','roleplay','{"title":"x"}'::jsonb,false)$q$, 'violates check constraint');

-- storage
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into storage.objects(bucket_id,name,owner) values ('activity-assets','00000000-0000-0000-0000-0000000000a1/pic.png','00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_err('M29 teacher cannot write into another teacher folder', $q$insert into storage.objects(bucket_id,name) values ('activity-assets','00000000-0000-0000-0000-0000000000a2/x.png')$q$, 'row-level security');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('M30 other teacher cannot read it', (select count(*) from storage.objects)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('M31 learner cannot read an unreferenced asset', (select count(*) from storage.objects)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.expect_err('M32 learner cannot upload', $q$insert into storage.objects(bucket_id,name) values ('activity-assets','00000000-0000-0000-0000-0000000000c1/x.png')$q$, 'row-level security');
select pg_temp.as_admin();
update sessions set snapshot = jsonb_set(snapshot,'{extra}','"00000000-0000-0000-0000-0000000000a1/pic.png"') where id=(select id from _s where m='free');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('M33 learner can read an asset referenced by their session', (select count(*) from storage.objects)=1);

select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

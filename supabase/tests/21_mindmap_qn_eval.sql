\set ON_ERROR_STOP on
create temp table _res(name text, ok boolean, info text); grant all on _res to public;
create or replace function pg_temp.as_user(uid uuid, anon boolean default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated','is_anonymous', anon)::text, false); set role authenticated; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',false); end $$;
create or replace function pg_temp.check(n text, c boolean, i text default '') returns void language plpgsql as $$ begin insert into _res values (n, coalesce(c,false), i); end $$;
create or replace function pg_temp.expect_err(n text, q text, frag text) returns void language plpgsql as $$
begin begin execute q; insert into _res values (n,false,'no error raised'); exception when others then insert into _res values (n, position(frag in sqlerrm)>0 or sqlstate=frag, sqlerrm); end; end $$;
insert into auth.users(id,is_anonymous) values
 ('00000000-0000-0000-0000-0000000000f1',false),('00000000-0000-0000-0000-0000000000f2',false),('00000000-0000-0000-0000-0000000000c1',true),('00000000-0000-0000-0000-0000000000c2',true),('00000000-0000-0000-0000-0000000000c3',true) on conflict do nothing;
create temp table _s(k text, id uuid, code text); grant all on _s to public;
create temp table _p(k text, id uuid); grant all on _p to public;
create or replace function pg_temp.mk(k text, fam text, fmt text, c jsonb) returns void language plpgsql as $f$
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
  insert into _s select k, s.id, s.join_code from public.create_session((public.save_activity(null,fam,fmt, jsonb_build_object('title',k,'instr','Go','mode',case when fmt='roleplay' then 'pair' else 'class' end,'set','{}'::jsonb,'pm','{}'::jsonb,'cap','{}'::jsonb,'c',c), true)->>'activity_id')::uuid, null,'','',false,10) s;
end $f$;
create or replace function pg_temp.joinall(k text) returns void language plpgsql as $f$
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true); insert into _p select k||'1', (public.join_session((select code from _s where _s.k=$1),'Ana')->>'participant_id')::uuid;
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true); insert into _p select k||'2', (public.join_session((select code from _s where _s.k=$1),'Ben')->>'participant_id')::uuid;
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', true); insert into _p select k||'3', (public.join_session((select code from _s where _s.k=$1),'Cy')->>'participant_id')::uuid;
end $f$;
-- ===== mind map
select pg_temp.mk('mm','exchange_interview','board', '{"type":"mind","topic":"Food","perms":{"add":true,"move":true}}'::jsonb);
select pg_temp.joinall('mm');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1'); select public.start_session((select id from _s where k='mm'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
create temp table _b(k text, id uuid); grant all on _b to public;
insert into _b select 'a', (public.board_add_item((select id from _s where k='mm'),'Fruit',null,null,null,null))::uuid;
insert into _b select 'b', (public.board_add_item((select id from _s where k='mm'),'Apple',null,(select id from _b where k='a'),null,null))::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
insert into _b select 'c', (public.board_add_item((select id from _s where k='mm'),'Veg',null,null,null,null))::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.board_set_parent((select id from _b where k='b'), (select id from _b where k='c'));
select pg_temp.as_admin();
select pg_temp.check('MM1 author re-parents own idea', (select parent_id from board_items where id=(select id from _b where k='b'))=(select id from _b where k='c'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.expect_err('MM2 cannot move someone elses idea', format($q$select public.board_set_parent(%L,null)$q$, (select id from _b where k='c')), 'not_allowed');
select pg_temp.expect_err('MM3 cycle refused', format($q$select public.board_set_parent(%L,%L)$q$, (select id from _b where k='a'), (select id from _b where k='a')), 'cycle');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_err('MM4 teacher cycle refused (c under its own child)', format($q$select public.board_set_parent(%L,%L)$q$, (select id from _b where k='c'), (select id from _b where k='b')), 'cycle');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_err('MM5 other teacher refused', format($q$select public.board_set_parent(%L,null)$q$, (select id from _b where k='a')), 'not_allowed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.board_set_parent((select id from _b where k='b'), null);
select pg_temp.as_admin();
select pg_temp.check('MM6 teacher moves to root', (select parent_id from board_items where id=(select id from _b where k='b')) is null);
-- ===== questionnaire points and results
select pg_temp.mk('qn','exchange_interview','questionnaire', jsonb_build_object('resp',2,'auto',true,'rowPts',3,'donePts',10,'qs','[
 {"id":"n1","text":"Wake up?","type":"text","opts":""},{"id":"n2","text":"Breakfast?","type":"yesno","opts":""},
 {"id":"n3","text":"Travel","type":"choice","opts":"Bus, Car, Walk"},{"id":"n4","text":"Sleep","type":"number","opts":""},
 {"id":"n5","text":"Hobbies","type":"multi","opts":"Music, Sport, Art"}]'::jsonb));
select pg_temp.joinall('qn');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1'); select public.start_session((select id from _s where k='qn'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.survey_save_row((select id from _s where k='qn'), (select id from _p where k='qn2'), '{"n1":"7:00","n2":"yes","n3":"Bus","n4":"7","n5":["Music","Art"]}');
select pg_temp.as_admin();
select pg_temp.check('QN1 one row earns rowPts', (select coalesce(sum(points),0) from score_events where participant_id=(select id from _p where k='qn1') and kind='participation')=3);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.survey_save_row((select id from _s where k='qn'), (select id from _p where k='qn2'), '{"n1":"6:30"}');
select pg_temp.as_admin();
select pg_temp.check('QN2 editing the same row does not pay again', (select coalesce(sum(points),0) from score_events where participant_id=(select id from _p where k='qn1'))=3);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.survey_save_row((select id from _s where k='qn'), (select id from _p where k='qn3'), '{"n2":"no","n3":"Car","n4":"9","n5":["Art"]}');
select pg_temp.as_admin();
select pg_temp.check('QN3 finishing all required rows adds the bonus', (select coalesce(sum(points),0) from score_events where participant_id=(select id from _p where k='qn1'))=3+3+10, (select string_agg(kind||points,',') from score_events where participant_id=(select id from _p where k='qn1')));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('QN4 learners cannot see results before reveal', (public.survey_results((select id from _s where k='qn'))->>'visible')='false');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.check('QN5 teacher sees results with counts', (public.survey_results((select id from _s where k='qn')) #>> '{questions,1,data,no}')='1' and (public.survey_results((select id from _s where k='qn')) #>> '{questions,3,data,avg}')::numeric=9.00);
select pg_temp.check('QN6 results carry no names', public.survey_results((select id from _s where k='qn'))::text !~ 'Ana|Ben|Cy');
select public.set_runtime((select id from _s where k='qn'), '{"qn_revealed":true}'::jsonb);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', true);
select pg_temp.check('QN7 learners see results after the teacher shows them', (public.survey_results((select id from _s where k='qn'))->>'visible')='true');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_err('QN8 stranger cannot read results', format($q$select public.survey_results(%L)$q$, (select id from _s where k='qn')), 'not_in_session');
-- ===== role-play evaluation
select pg_temp.mk('rp','exchange_interview','roleplay', jsonb_build_object('scenario','Cafe','objective','Order','timer',5,'reflect',true,
 'eval','{"self":{"on":true,"scale":5},"peer":{"on":true,"criteria":["Clear","Polite"],"scale":3,"comment":"required"},"teacher":{"on":true}}'::jsonb,
 'roles','[{"name":"Customer","goal":"g","priv":"p","expr":"e"},{"name":"Waiter","goal":"g","priv":"p","expr":"e"}]'::jsonb,
 'stages','[{"id":"s1","prompt":"Greet"}]'::jsonb));
select pg_temp.joinall('rp');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.set_groups((select id from _s where k='rp'), format('[{"label":"P1","members":[{"participant":"%s","role":"A"},{"participant":"%s","role":"B"}]}]', (select id from _p where k='rp1'), (select id from _p where k='rp2'))::jsonb);
select public.start_session((select id from _s where k='rp'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.rp_start((select id from _s where k='rp'));
select pg_temp.check('RE1 finish goes to self rating first', (public.rp_finish((select id from _s where k='rp')) #>> '{progress,step}')='selfev');
select pg_temp.expect_err('RE2 rating outside the scale refused', format($q$select public.rp_submit_self(%L, 9, '')$q$, (select id from _s where k='rp')), 'invalid_rating');
select pg_temp.check('RE3 self rating moves on to partner rating', (public.rp_submit_self((select id from _s where k='rp'), 4, 'ok') #>> '{progress,step}')='peerev');
select pg_temp.expect_err('RE4 partner rating needs every criterion', format($q$select public.rp_submit_peer(%L, '{"0":2}', 'x')$q$, (select id from _s where k='rp')), 'rate_every_criterion');
select pg_temp.expect_err('RE5 required comment enforced', format($q$select public.rp_submit_peer(%L, '{"0":2,"1":3}', '')$q$, (select id from _s where k='rp')), 'comment_required');
select pg_temp.check('RE6 partner rating moves on to reflection', (public.rp_submit_peer((select id from _s where k='rp'), '{"0":2,"1":3}', 'Clear speaker') #>> '{progress,step}')='reflect');
select pg_temp.check('RE7 reflection finishes', (public.rp_submit_reflection((select id from _s where k='rp'), 'good') #>> '{progress,step}')='done');
select pg_temp.expect_err('RE8 cannot rate again out of turn', format($q$select public.rp_submit_self(%L, 3, '')$q$, (select id from _s where k='rp')), 'not_in_self_rating');
select pg_temp.as_admin();
select pg_temp.check('RE9 partner rating targets the partner only', (select count(*) from rp_evals where kind='peer' and target_participant=(select id from _p where k='rp2'))=1 and (select count(*) from rp_evals where kind='peer')=1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
select pg_temp.check('RE10 learners cannot read evaluations', (select count(*) from rp_evals)=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_err('RE11 teacher cannot rate an unfinished learner', format($q$select public.rp_teacher_rate(%L, %L, 'meets')$q$, (select id from _s where k='rp'), (select id from _p where k='rp2')), 'not_finished');
select public.rp_teacher_rate((select id from _s where k='rp'), (select id from _p where k='rp1'), 'meets');
select public.rp_teacher_rate((select id from _s where k='rp'), (select id from _p where k='rp1'), 'partly');
select pg_temp.check('RE12 teacher rating is stored once and can change', (select count(*) from rp_evals where kind='teacher')=1 and (select rating->>'v' from rp_evals where kind='teacher')='partly');
select pg_temp.expect_err('RE13 invalid teacher value refused', format($q$select public.rp_teacher_rate(%L, %L, 'great')$q$, (select id from _s where k='rp'), (select id from _p where k='rp1')), 'invalid_rating');
select pg_temp.as_admin();
select pg_temp.check('RE14 evaluations never change points', (select count(*) from score_events where session_id=(select id from _s where k='rp') and kind in ('performance','teacher'))=0);
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

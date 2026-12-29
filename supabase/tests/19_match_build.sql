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
 ('00000000-0000-0000-0000-0000000000c1',true),('00000000-0000-0000-0000-0000000000c2',true),('00000000-0000-0000-0000-0000000000c3',true) on conflict do nothing;
create temp table _s(k text, id uuid, code text); grant all on _s to public;
create temp table _p(k text, u text, id uuid); grant all on _p to public;
create or replace function pg_temp.sid(k text) returns uuid language sql as $$ select id from _s where _s.k=$1 $$;
create or replace function pg_temp.mk(k text, fmt text, c jsonb, mode text default 'solo') returns void language plpgsql as $$
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
  insert into _s select k, s.id, s.join_code from public.create_session((public.save_activity(null,'match_build',fmt, jsonb_build_object('title',k,'instr','Play','mode',mode,'set','{}'::jsonb,'pm','{}'::jsonb,'cap','{}'::jsonb,'c',c), true)->>'activity_id')::uuid, null,'','',false,10) s;
end $$;
create or replace function pg_temp.join(k text, u text, nm text) returns void language plpgsql as $$
begin perform pg_temp.as_user(('00000000-0000-0000-0000-0000000000' || u)::uuid, true);
  insert into _p select k, u, (public.join_session((select code from _s where _s.k=$1), nm)->>'participant_id')::uuid; end $$;
create or replace function pg_temp.sudo(q text) returns jsonb language plpgsql as $$
declare c text := current_setting('request.jwt.claims', true); r text := current_user; v jsonb; begin
  reset role; perform set_config('request.jwt.claims','',false); execute q into v;
  perform set_config('request.jwt.claims', coalesce(c,''), false); execute 'set role ' || quote_ident(r); return v; end $$;
create or replace function pg_temp.keys(k text) returns jsonb language sql as $$ select pg_temp.sudo(format('select key from session_keys where session_id = %L and item_id=''mb''', pg_temp.sid(k))) $$;
create or replace function pg_temp.pts(k text, u text) returns bigint language sql as $$ select pg_temp.sudo(format('select to_jsonb(coalesce(sum(points),0)) from score_events where session_id=%L and participant_id=(select id from _p where k=%L and u=%L)', pg_temp.sid(k), k, u))::text::bigint $$;
create or replace function pg_temp.snap(k text) returns jsonb language sql as $$ select pg_temp.sudo(format('select snapshot->''c'' from sessions where id = %L', pg_temp.sid(k))) $$;
create or replace function pg_temp.startit(k text) returns void language plpgsql as $$ begin perform pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); perform public.start_session(pg_temp.sid(k)); end $$;
create or replace function pg_temp.pairs3() returns jsonb language sql as $$ select '[{"id":"p1","a":{"t":"dog","img":""},"b":{"t":"perro","img":""}},{"id":"p2","a":{"t":"cat","img":""},"b":{"t":"gato","img":""}},{"id":"p3","a":{"t":"bird","img":""},"b":{"t":"pajaro","img":""}}]'::jsonb $$;
create or replace function pg_temp.o(extra jsonb) returns jsonb language sql as $$ select '{"time":0,"shuffle":true,"tries":0,"diff":"normal","pts":10,"reveal":false}'::jsonb || extra $$;

-- ===================== Match pairs
select pg_temp.mk('mp','mpairs', pg_temp.o(jsonb_build_object('rel','wm','pairs',pg_temp.pairs3(),'tries',3)));
select pg_temp.join('mp','c1','Ana'); select pg_temp.join('mp','c2','Ben');
select pg_temp.startit('mp');
select pg_temp.check('B01 snapshot holds no pairing and no original ids', pg_temp.snap('mp')::text !~ '"map"|p1|p2' and jsonb_array_length(pg_temp.snap('mp')->'left')=3);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
create temp table _v(k text, v jsonb); grant all on _v to public;
insert into _v select 'mp', public.mb_open(pg_temp.sid('mp'));
select pg_temp.check('B02 board is created when the learner opens it', (select v #>> '{state,kind}' from _v where k='mp')='mpairs');
-- build links using the hidden map (admin), then send 2 right + 1 wrong
create temp table _l(k text, links jsonb); grant all on _l to public;
select pg_temp.as_admin();
insert into _l select 'mp', jsonb_build_object(
  (select key from jsonb_each_text(pg_temp.keys('mp')->'map') limit 1 offset 0), (select value from jsonb_each_text(pg_temp.keys('mp')->'map') limit 1 offset 0),
  (select key from jsonb_each_text(pg_temp.keys('mp')->'map') limit 1 offset 1), (select value from jsonb_each_text(pg_temp.keys('mp')->'map') limit 1 offset 1),
  (select key from jsonb_each_text(pg_temp.keys('mp')->'map') limit 1 offset 2), (select value from jsonb_each_text(pg_temp.keys('mp')->'map') limit 1 offset 1));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
insert into _v select 'mp1', public.mb_check_pairs(pg_temp.sid('mp'), (select links from _l where k='mp'));
select pg_temp.check('B03 two right one wrong: 2 locked in, 1 wrong, normal hint', (select jsonb_array_length(v #> '{state,pub,done}') from _v where k='mp1')=2 and (select (v #>> '{state,wrong}')::int from _v where k='mp1')=1 and (select v #>> '{state,pub,msg}' from _v where k='mp1') like '2 correct. 1 match is not right.%');
select pg_temp.check('B04 points awarded by the database', pg_temp.pts('mp','c1')=20);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.expect_err('B05 links to unknown cards are refused', format($q$select public.mb_check_pairs(%L, '{"lx":"ry"}')$q$, pg_temp.sid('mp')), 'invalid_link');
select pg_temp.as_admin();
create temp table _l2(k text, links jsonb); grant all on _l2 to public;
insert into _l2 select 'mp', (select jsonb_object_agg(key, value) from jsonb_each_text(pg_temp.keys('mp')->'map') where key not in (select x->>'l' from jsonb_array_elements((select v #> '{state,pub,done}' from _v where k='mp1')) x));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
insert into _v select 'mp2', public.mb_check_pairs(pg_temp.sid('mp'), (select links from _l2));
select pg_temp.check('B06 finishing: done, the corrected pair earns half', (select v #>> '{state,done}' from _v where k='mp2')='true' and pg_temp.pts('mp','c1')=25);
select pg_temp.check('B07 nothing more can be changed once done', (select (public.mb_check_pairs(pg_temp.sid('mp'), (select links from _l2))) #>> '{state,done}')='true' and pg_temp.pts('mp','c1')=25);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
select pg_temp.check('B08 another learner has their own empty board', (select public.mb_open(pg_temp.sid('mp')) #>> '{state,done}')='false' and pg_temp.pts('mp','c2')=0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check('B09 teacher sees both boards (no hidden columns)', (select count(*) from mb_state)=2);
select pg_temp.expect_err('B10 teacher cannot read hidden state', 'select sec from mb_state', 'permission denied');

-- ===================== Dominoes
select pg_temp.mk('dm','domino', pg_temp.o(jsonb_build_object('cards', pg_temp.pairs3(), 'tries', 2)));
select pg_temp.join('dm','c1','Ana'); select pg_temp.startit('dm');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
insert into _v select 'dm', public.mb_open(pg_temp.sid('dm'));
select pg_temp.check('B11 domino starts with the first tile placed', jsonb_array_length((select v #> '{state,pub,chain}' from _v where k='dm'))=1 and (select v #>> '{state,pub,chain,0}' from _v where k='dm') = (pg_temp.keys('dm')->'order'->>0));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('B12 wrong tile is refused with the normal message', (select public.mb_place_tile(pg_temp.sid('dm'), pg_temp.keys('dm')->'order'->>2) #>> '{state,pub,msg}')='That tile does not fit here');
select pg_temp.check('B13 right tile connects and scores', (select public.mb_place_tile(pg_temp.sid('dm'), pg_temp.keys('dm')->'order'->>1) #>> '{state,pub,msg}')='Connected!' and pg_temp.pts('dm','c1')=10);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('B14 last tile finishes the chain', (select public.mb_place_tile(pg_temp.sid('dm'), pg_temp.keys('dm')->'order'->>2) #>> '{state,done}')='true' and pg_temp.pts('dm','c1')=15);

-- ===================== Sentence builder
select pg_temp.mk('sb','sbuild', pg_temp.o(jsonb_build_object('shufChunks',true,'tries',2,'reveal',true,'items','[{"id":"s1","text":"I like tea","chunks":"I | like | tea","custom":false},{"id":"s2","text":"She runs fast","chunks":"She | runs | fast","custom":false}]'::jsonb)));
select pg_temp.join('sb','c1','Ana'); select pg_temp.startit('sb');
select pg_temp.check('B15 snapshot never carries the sentences', pg_temp.snap('sb')::text !~ 'I like tea|She runs fast');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
insert into _v select 'sb', public.mb_open(pg_temp.sid('sb'));
create or replace function pg_temp.slots(k text, item text, wrong boolean) returns jsonb language plpgsql as $$
declare disp jsonb; ans jsonb; r jsonb := '[]'; j int; i int; n int; rev boolean := wrong; begin
  select pg_temp.keys(k)->'items'->item into disp; ans := disp->'ans'; disp := disp->'disp'; n := jsonb_array_length(ans);
  for j in 0..n-1 loop
    for i in 0..n-1 loop if disp->>i = ans->>j then r := r || to_jsonb(i); exit; end if; end loop; end loop;
  if wrong then r := jsonb_set(jsonb_set(r,'{0}', r->1), '{1}', r->0); end if;
  return r; end $$;
select pg_temp.as_admin();
create temp table _it(k text, cur text); grant all on _it to public;
insert into _it select 'sb', (select v #>> '{state,pub,order,0}' from _v where k='sb');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.expect_err('B16 only the current sentence can be checked', format($q$select public.mb_check_sentence(%L, 'zzz', '[0,1,2]')$q$, pg_temp.sid('sb')), 'not_current_sentence');
select pg_temp.check('B17 wrong order: normal feedback counts misplaced words', (select public.mb_check_sentence(pg_temp.sid('sb'), (select cur from _it), pg_temp.slots('sb',(select cur from _it),true)) #>> '{state,pub,msg}') like 'Not quite. 2 words are in the wrong place.');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('B18 correct order after one mistake earns half', (select public.mb_check_sentence(pg_temp.sid('sb'), (select cur from _it), pg_temp.slots('sb',(select cur from _it),false)) #>> '{state,pub,msg}')='Correct!' and pg_temp.pts('sb','c1')=5);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.mb_next_sentence(pg_temp.sid('sb'));
select pg_temp.as_admin();
update _it set cur = (select v #>> '{state,pub,order,1}' from _v where k='sb');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.mb_check_sentence(pg_temp.sid('sb'), (select cur from _it), pg_temp.slots('sb',(select cur from _it),true));
select pg_temp.check('B19 attempts used up: locked and the sentence revealed', (select public.mb_check_sentence(pg_temp.sid('sb'), (select cur from _it), pg_temp.slots('sb',(select cur from _it),true)) #>> '{state,pub,s}') ~ 'locked.*true' );
select pg_temp.check('B20 not all solved: the activity ends for the learner', (select public.mb_open(pg_temp.sid('sb')) #>> '{state,out}')='true');

-- ===================== Sort it
select pg_temp.mk('so','sortit', pg_temp.o(jsonb_build_object('tries',2,'diff','easy','cats','[{"id":"c1","name":"Fruit","items":[{"id":"i1","t":"apple","img":""},{"id":"i2","t":"pear","img":""}]},{"id":"c2","name":"Animal","items":[{"id":"i3","t":"dog","img":""}]}]'::jsonb)));
select pg_temp.join('so','c1','Ana'); select pg_temp.startit('so');
select pg_temp.check('B21 snapshot lists items and categories but not which is which', jsonb_array_length(pg_temp.snap('so')->'items')=3 and pg_temp.snap('so')::text !~ '"cat"');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
insert into _v select 'so', public.mb_open(pg_temp.sid('so'));
create or replace function pg_temp.item_of(k text, t text) returns text language plpgsql as $$ declare r text; begin select x->>'id' into r from jsonb_array_elements(pg_temp.snap(k)->'items') x where x->>'t'=t; return r; end $$;
create or replace function pg_temp.cat_of(k text, item text) returns text language plpgsql as $$ begin return pg_temp.keys(k)->'cat'->>item; end $$;
select pg_temp.as_admin();
create temp table _o(k text, apple text, dog text, pear text, fruit text, animal text); grant all on _o to public;
insert into _o select 'so', pg_temp.item_of('so','apple'), pg_temp.item_of('so','dog'), pg_temp.item_of('so','pear'), pg_temp.cat_of('so', pg_temp.item_of('so','apple')), pg_temp.cat_of('so', pg_temp.item_of('so','dog'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('B22 wrong category: easy mode hints the right one', (select public.mb_sort(pg_temp.sid('so'), (select apple from _o), (select animal from _o)) #>> '{state,pub,hint,cat}') = (select fruit from _o));
select pg_temp.check('B23 right category scores half after a mistake', (select public.mb_sort(pg_temp.sid('so'), (select apple from _o), (select fruit from _o)) #>> '{state,pub,msg}')='Correct!' and pg_temp.pts('so','c1')=5);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.expect_err('B24 an item cannot be placed twice', format($q$select public.mb_sort(%L, %L, %L)$q$, pg_temp.sid('so'), (select apple from _o), (select fruit from _o)), 'invalid_move');
select public.mb_sort(pg_temp.sid('so'), (select dog from _o), (select animal from _o));
select pg_temp.check('B25 second wrong placement would end it (tries = 2, one used)', (select public.mb_sort(pg_temp.sid('so'), (select pear from _o), (select animal from _o)) #>> '{state,out}')='true');

-- ===================== Memory
select pg_temp.mk('me','memory', pg_temp.o(jsonb_build_object('pairs', pg_temp.pairs3(), 'use', 0, 'tries', 0)));
select pg_temp.join('me','c1','Ana'); select pg_temp.startit('me');
select pg_temp.check('B26 snapshot has no card faces', pg_temp.snap('me')::text !~ 'dog|perro|cat|gato' and (pg_temp.snap('me')->>'n')::int=3);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
insert into _v select 'me', public.mb_open(pg_temp.sid('me'));
select pg_temp.check('B27 the board has 6 face-down cards and shows none of the faces', (select v #>> '{state,pub,ncards}' from _v where k='me')='6' and (select v::text from _v where k='me') !~ 'dog|perro');
create or replace function pg_temp.card_idx(c text, pair_idx int) returns int[] language plpgsql as $$ declare cards jsonb; p text; a int; b int; begin
  cards := pg_temp.sudo(format('select sec->''cards'' from mb_state where session_id=%L limit 1', pg_temp.sid(c)));
  select x->>'p' into p from jsonb_array_elements(cards) x offset pair_idx limit 1; -- first card's pair
  select min(o-1), max(o-1) into a, b from jsonb_array_elements(cards) with ordinality t(x,o) where x->>'p' = p; return array[a,b]; end $$;
select pg_temp.as_admin();
create temp table _m(k text, a int, b int, c int); grant all on _m to public;
insert into _m select 'me', (pg_temp.card_idx('me',0))[1], (pg_temp.card_idx('me',0))[2], (select o-1 from (select x, o from jsonb_array_elements((select sec->'cards' from mb_state where session_id=pg_temp.sid('me'))) with ordinality t(x,o)) z where x->>'p' <> (select sec #>> '{cards,0,p}' from mb_state where session_id=pg_temp.sid('me')) limit 1);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.mb_flip(pg_temp.sid('me'), (select a from _m));
select pg_temp.check('B28 a flipped card shows only its own face', jsonb_array_length((select public.mb_open(pg_temp.sid('me')) #> '{state,pub,up}'))=1);
select pg_temp.check('B29 mismatch: counted, both cards shown', (select (public.mb_flip(pg_temp.sid('me'), (select c from _m)) #>> '{state,pub,msg}'))='Not a match' and (select (public.mb_open(pg_temp.sid('me')) #>> '{state,wrong}')::int)=1);
select pg_temp.check('B30 the next flip hides the mismatch and a match scores', (select public.mb_flip(pg_temp.sid('me'), (select a from _m)) #>> '{state,pub,pend}')='false');
select pg_temp.check('B31 matching pair found', (select public.mb_flip(pg_temp.sid('me'), (select b from _m)) #>> '{state,pub,msg}')='Match!' and pg_temp.pts('me','c1')=10);
select pg_temp.check('B31b matched pair reports card positions', (select public.mb_open(pg_temp.sid('me')) #> '{state,pub,matched,0,ix}') is not null and (select jsonb_array_length(public.mb_open(pg_temp.sid('me')) #> '{state,pub,matched,0,ix}'))=2);

-- ===================== Team (group) board shared
select pg_temp.mk('tm','mpairs', pg_temp.o(jsonb_build_object('rel','wm','pairs',pg_temp.pairs3())), 'group');
select pg_temp.join('tm','c1','Ana'); select pg_temp.join('tm','c2','Ben'); select pg_temp.join('tm','c3','Cy');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_groups(pg_temp.sid('tm'), format('[{"label":"Team 1","members":[{"participant":"%s","role":""},{"participant":"%s","role":""}]}]', (select id from _p where k='tm' and u='c1'), (select id from _p where k='tm' and u='c2'))::jsonb);
select pg_temp.startit('tm');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', true);
select pg_temp.expect_err('B32 a learner without a team cannot play a team activity', format($q$select public.mb_open(%L)$q$, pg_temp.sid('tm')), 'no_team_yet');
select pg_temp.as_admin();
create temp table _tl(links jsonb); grant all on _tl to public;
insert into _tl select jsonb_build_object((select key from jsonb_each_text(pg_temp.keys('tm')->'map') limit 1), (select value from jsonb_each_text(pg_temp.keys('tm')->'map') limit 1));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select public.mb_check_pairs(pg_temp.sid('tm'), (select links from _tl));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', true);
select pg_temp.check('B33 teammate sees the shared progress', jsonb_array_length((select public.mb_open(pg_temp.sid('tm')) #> '{state,pub,done}'))=1);
select pg_temp.check('B34 points go to the learner who moved', pg_temp.pts('tm','c1')=10 and pg_temp.pts('tm','c2')=0);

-- ===================== time limit
select pg_temp.mk('tl','mpairs', pg_temp.o(jsonb_build_object('rel','wm','pairs',pg_temp.pairs3(),'time',1)));
select pg_temp.join('tl','c1','Ana'); select pg_temp.startit('tl');
select pg_temp.as_admin();
update sessions set started_at = now() - interval '5 minutes' where id=pg_temp.sid('tl');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', true);
select pg_temp.check('B35 after the time limit the board is closed', (select public.mb_open(pg_temp.sid('tl')) #>> '{state,out}')='true');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check('B36 another teacher sees no boards', (select count(*) from mb_state)=0);

select pg_temp.as_admin();
select name, case when ok then 'PASS' else 'FAIL' end, case when ok then '' else info end from _res order by name;
select count(*) filter (where not ok) as failures, count(*) as checks from _res \gset
\echo CHECKS :checks FAILURES :failures
do $$ begin if (select count(*) from _res where not ok)>0 then raise exception 'DB tests failed'; end if; end $$;

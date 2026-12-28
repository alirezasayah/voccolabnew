-- Match & Build (matching pairs, dominoes, sentence builder, sort it, memory). Server-authoritative:
-- the correct pairing / chain / sentence / categories / card faces never leave the database. Learners send moves and receive
-- feedback and their own board state. Points use score_events (kind 'performance'); an optional time bonus uses kind 'completion'.
-- Solo: the board belongs to the learner. Group mode: the board belongs to the learner's group (shared); points go to whoever moved.
-- NOT included: pictures on cards.
create or replace function public.cc_launchable(family text, format text) returns boolean language sql immutable as $$
  select (family = 'answer_check' and format = 'quiz')
      or (family = 'exchange_interview' and format in ('interview','questionnaire','fsw','board','infogap','roleplay'))
      or (family = 'match_build' and format in ('mpairs','domino','sbuild','sortit','memory'))
$$;

create or replace function public.cc_jshuf(a jsonb) returns jsonb language sql volatile as $$
  select coalesce(jsonb_agg(x order by random()), '[]'::jsonb) from jsonb_array_elements(coalesce(a, '[]'::jsonb)) x $$;
create or replace function public.cc_tok() returns text language sql volatile as $$ select substr(md5(random()::text || clock_timestamp()::text), 1, 8) $$;
create or replace function public.cc_norm(t text) returns text language sql immutable as $$ select regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g') $$;

-- ---------------------------------------------------------------- hide the answers when a session is created
create or replace function public.cc_mb_hide() returns trigger language plpgsql security definer set search_path = public as $$
declare c jsonb := new.snapshot -> 'c'; f text := new.format; shuf boolean := coalesce((c->>'shuffle')::boolean, true);
  pub jsonb; sec jsonb := '{}'::jsonb; p jsonb; i jsonb; k jsonb; lid text; rid text; tid text; L jsonb := '[]'; R jsonb := '[]'; mp jsonb := '{}'; tiles jsonb := '[]'; ord jsonb := '[]'; items jsonb := '[]'; kitems jsonb := '{}';
  cats jsonb := '[]'; sitems jsonb := '[]'; imap jsonb := '{}'; prs jsonb := '[]'; ans jsonb; disp jsonb; n int; tries int := 0; ch text[]; sh boolean := coalesce((c->>'shufChunks')::boolean, true); t0 text; nn int;
begin
  if new.family <> 'match_build' then return new; end if;
  pub := jsonb_build_object('time', coalesce((c->>'time')::numeric, 0), 'shuffle', shuf, 'tries', coalesce((c->>'tries')::int, 0), 'diff', coalesce(c->>'diff', 'normal'),
    'pts', greatest(1, least(100, coalesce((c->>'pts')::numeric, 10)::int)), 'reveal', coalesce((c->>'reveal')::boolean, false), 'rel', coalesce(c->>'rel', 'wm'));
  if f = 'mpairs' or f = 'memory' then
    for p in select * from jsonb_array_elements(coalesce(c->'pairs', '[]'::jsonb)) loop
      if btrim(coalesce(p#>>'{a,t}', '')) = '' or btrim(coalesce(p#>>'{b,t}', '')) = '' then continue; end if;
      if f = 'mpairs' then
        lid := 'l' || public.cc_tok(); rid := 'r' || public.cc_tok();
        L := L || jsonb_build_array(jsonb_build_object('id', lid, 't', p#>>'{a,t}')); R := R || jsonb_build_array(jsonb_build_object('id', rid, 't', p#>>'{b,t}')); mp := mp || jsonb_build_object(lid, rid);
      else prs := prs || jsonb_build_array(jsonb_build_object('p', public.cc_tok(), 'a', p#>>'{a,t}', 'b', p#>>'{b,t}')); end if;
    end loop;
    if f = 'mpairs' then
      n := jsonb_array_length(L);
      pub := pub || jsonb_build_object('left', case when shuf then public.cc_jshuf(L) else L end,
        'right', case when shuf or n < 2 then public.cc_jshuf(R) else (select coalesce(jsonb_agg(x order by o), '[]'::jsonb) from (select x, ((ordinality - 2 + n) % n) o from jsonb_array_elements(R) with ordinality as t(x, ordinality)) z) end, 'total', n);
      sec := jsonb_build_object('map', mp);
    else
      n := jsonb_array_length(prs);
      pub := pub || jsonb_build_object('n', n, 'use', case when coalesce((c->>'use')::int, 0) > 0 then least((c->>'use')::int, n) else n end);
      sec := jsonb_build_object('pairs', prs);
    end if;
  elsif f = 'domino' then
    for p in select * from jsonb_array_elements(coalesce(c->'cards', '[]'::jsonb)) loop
      if btrim(coalesce(p#>>'{a,t}', '')) = '' or btrim(coalesce(p#>>'{b,t}', '')) = '' then continue; end if;
      tid := public.cc_tok(); tiles := tiles || jsonb_build_array(jsonb_build_object('id', tid, 'a', p#>>'{a,t}', 'b', p#>>'{b,t}')); ord := ord || to_jsonb(tid);
    end loop;
    pub := pub || jsonb_build_object('tiles', case when shuf then public.cc_jshuf(tiles) else tiles end, 'total', greatest(jsonb_array_length(tiles) - 1, 0));
    sec := jsonb_build_object('order', ord);
  elsif f = 'sbuild' then
    for p in select * from jsonb_array_elements(coalesce(c->'items', '[]'::jsonb)) loop
      select coalesce(jsonb_agg(btrim(x)) filter (where btrim(x) <> ''), '[]'::jsonb) into ans from unnest(string_to_array(coalesce(p->>'chunks', ''), '|')) x;
      if jsonb_array_length(ans) < 2 or public.cc_norm(p->>'text') = '' then continue; end if;
      disp := ans;
      if sh then for nn in 1..6 loop disp := public.cc_jshuf(ans); exit when disp <> ans; end loop; end if;
      tid := public.cc_tok();
      items := items || jsonb_build_array(jsonb_build_object('id', tid, 'ch', disp));
      kitems := kitems || jsonb_build_object(tid, jsonb_build_object('ans', ans, 'disp', disp));
    end loop;
    pub := pub || jsonb_build_object('items', items, 'total', jsonb_array_length(items));
    sec := jsonb_build_object('items', kitems);
  elsif f = 'sortit' then
    for k in select * from jsonb_array_elements(coalesce(c->'cats', '[]'::jsonb)) loop
      cats := cats || jsonb_build_array(jsonb_build_object('id', k->>'id', 'name', coalesce(k->>'name', '')));
      for i in select * from jsonb_array_elements(coalesce(k->'items', '[]'::jsonb)) loop
        if btrim(coalesce(i->>'t', '')) = '' then continue; end if;
        tid := public.cc_tok(); sitems := sitems || jsonb_build_array(jsonb_build_object('id', tid, 't', i->>'t')); imap := imap || jsonb_build_object(tid, k->>'id');
      end loop;
    end loop;
    pub := pub || jsonb_build_object('cats', cats, 'items', case when shuf then public.cc_jshuf(sitems) else sitems end, 'total', jsonb_array_length(sitems));
    sec := jsonb_build_object('cat', imap);
  end if;
  insert into public.session_keys(session_id, item_id, key) values (new.id, 'mb', sec);
  update public.sessions set snapshot = jsonb_set(snapshot, '{c}', pub) where id = new.id;
  return new;
end $$;
create trigger sessions_mb_hide after insert on public.sessions for each row execute function public.cc_mb_hide();

-- ---------------------------------------------------------------- state
create table public.mb_state (
  session_id uuid not null references public.sessions(id) on delete cascade,
  owner_id uuid not null,                       -- participant id (solo) or group id (team)
  kind text not null,
  pub jsonb not null default '{}'::jsonb,       -- what the board shows
  sec jsonb not null default '{}'::jsonb,       -- hidden (memory card faces)
  done boolean not null default false, out boolean not null default false,
  wrong int not null default 0, checks int not null default 0, points int not null default 0, bonus int not null default 0,
  started_at timestamptz not null default now(), finished_at timestamptz, updated_at timestamptz not null default now(),
  primary key (session_id, owner_id)
);
alter table public.mb_state enable row level security;
revoke all on public.mb_state from public, anon, authenticated;
grant select (session_id, owner_id, kind, done, out, wrong, checks, points, bonus, started_at, finished_at) on public.mb_state to authenticated;
create policy mb_state_teacher on public.mb_state for select to authenticated using (public.owns_session(session_id));

create or replace function public.cc_mb_init(s public.sessions, k jsonb) returns jsonb[] language plpgsql volatile as $$
declare c jsonb := s.snapshot -> 'c'; sec jsonb := k; pub jsonb; cards jsonb := '[]'; pr jsonb; sub jsonb; use int; ids jsonb; cat jsonb; n int;
begin
  if s.format = 'mpairs' then pub := jsonb_build_object('done', '[]'::jsonb, 'bad', '[]'::jsonb, 'miss', '{}'::jsonb, 'msg', '', 'ok', true); sec := '{}'::jsonb;
  elsif s.format = 'domino' then pub := jsonb_build_object('chain', jsonb_build_array(k #> '{order,0}'), 'miss', '{}'::jsonb, 'msg', '', 'ok', true); sec := '{}'::jsonb;
  elsif s.format = 'sbuild' then
    ids := (select coalesce(jsonb_agg(x->'id'), '[]'::jsonb) from jsonb_array_elements(c->'items') x);
    pub := jsonb_build_object('order', case when coalesce((c->>'shuffle')::boolean, true) then public.cc_jshuf(ids) else ids end, 'cur', 0, 's', '{}'::jsonb, 'msg', '', 'ok', true); sec := '{}'::jsonb;
  elsif s.format = 'sortit' then
    pub := jsonb_build_object('placed', (select coalesce(jsonb_object_agg(x->>'id', '[]'::jsonb), '{}'::jsonb) from jsonb_array_elements(c->'cats') x), 'miss', '{}'::jsonb, 'msg', '', 'ok', true, 'hint', null); sec := '{}'::jsonb;
  elsif s.format = 'memory' then
    use := (c->>'use')::int;
    sub := (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select x from jsonb_array_elements(case when coalesce((c->>'shuffle')::boolean, true) then public.cc_jshuf(k->'pairs') else k->'pairs' end) x limit use) z);
    for pr in select * from jsonb_array_elements(sub) loop
      cards := cards || jsonb_build_array(jsonb_build_object('p', pr->>'p', 't', pr->>'a'), jsonb_build_object('p', pr->>'p', 't', pr->>'b'));
    end loop;
    cards := public.cc_jshuf(cards); sec := jsonb_build_object('cards', cards, 'pairs', sub);
    pub := jsonb_build_object('ncards', jsonb_array_length(cards), 'total', jsonb_array_length(sub), 'up', '[]'::jsonb, 'matched', '[]'::jsonb, 'pend', false, 'miss', 0, 'msg', '', 'ok', true);
  end if;
  return array[pub, sec];
end $$;

create or replace function public.cc_mb_view(p_session uuid, p_owner uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare st public.mb_state; s public.sessions; left_s numeric := null; mins numeric;
begin
  select * into st from public.mb_state where session_id = p_session and owner_id = p_owner;
  if not found then return jsonb_build_object('state', null); end if;
  select * into s from public.sessions where id = p_session;
  mins := coalesce((s.snapshot #>> '{c,time}')::numeric, 0);
  if mins > 0 and s.started_at is not null then left_s := greatest(0, extract(epoch from (s.started_at + make_interval(secs => mins * 60) - now()))); end if;
  return jsonb_build_object('state', jsonb_build_object('kind', st.kind, 'pub', st.pub, 'done', st.done, 'out', st.out, 'wrong', st.wrong, 'checks', st.checks, 'points', st.points, 'bonus', st.bonus, 'left', left_s));
end $$;

-- Resolve who I am and which board I play on, create the board on first use, lock it, and apply the time limit.
create or replace function public.cc_mb_prelude(p_session uuid, p_kind text, p_move boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); owner uuid; gid uuid; k jsonb; ini jsonb[]; st public.mb_state; mins numeric; blocked boolean := false;
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.family <> 'match_build' or (p_kind is not null and s.format <> p_kind) then raise exception 'wrong_activity'; end if;
  if p_move and s.status <> 'live' then raise exception 'session_not_live'; end if;
  if s.mode = 'group' then
    select gm.group_id into gid from public.group_members gm where gm.session_id = s.id and gm.participant_id = pid;
    if gid is null then raise exception 'no_team_yet'; end if; owner := gid;
  else owner := pid; end if;
  if not exists (select 1 from public.mb_state where session_id = s.id and owner_id = owner) then
    if s.status <> 'live' then return jsonb_build_object('pid', pid, 'owner', owner, 'blocked', true, 'none', true); end if;
    select key into k from public.session_keys where session_id = s.id and item_id = 'mb';
    ini := public.cc_mb_init(s, k);
    insert into public.mb_state(session_id, owner_id, kind, pub, sec) values (s.id, owner, s.format, ini[1], ini[2]) on conflict do nothing;
  end if;
  select * into st from public.mb_state where session_id = s.id and owner_id = owner for update;
  mins := coalesce((s.snapshot #>> '{c,time}')::numeric, 0);
  if not st.done and not st.out and mins > 0 and s.started_at is not null and now() > s.started_at + make_interval(secs => mins * 60) then
    update public.mb_state set out = true, finished_at = now() where session_id = s.id and owner_id = owner; blocked := true;
  end if;
  if st.done or st.out or s.status <> 'live' then blocked := true; end if;
  return jsonb_build_object('pid', pid, 'owner', owner, 'blocked', blocked);
end $$;

create or replace function public.cc_mb_award(p_session uuid, p_pid uuid, p_owner uuid, p_unit text, p_pts int, p_kind text default 'performance') returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_pts <= 0 then return 0; end if;
  insert into public.score_events(session_id, participant_id, kind, points, ref) values (p_session, p_pid, p_kind, p_pts, 'mb:' || p_owner || ':' || p_unit) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return 0; end if;
  update public.mb_state set points = points + p_pts where session_id = p_session and owner_id = p_owner;
  return p_pts;
end $$;

create or replace function public.cc_mb_finish(p_session uuid, p_pid uuid, p_owner uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions; st public.mb_state; mins numeric; total int; pts int; left_s numeric; b int;
begin
  select * into s from public.sessions where id = p_session; select * into st from public.mb_state where session_id = p_session and owner_id = p_owner;
  update public.mb_state set done = true, finished_at = now() where session_id = p_session and owner_id = p_owner;
  mins := coalesce((s.snapshot #>> '{c,time}')::numeric, 0); total := coalesce((s.snapshot #>> '{c,total}')::int, 0); pts := (s.snapshot #>> '{c,pts}')::int;
  if s.format = 'memory' then total := coalesce((st.pub->>'total')::int, 0); end if;
  if mins > 0 and s.started_at is not null and total > 0 and st.wrong <= total then
    left_s := greatest(0, extract(epoch from (s.started_at + make_interval(secs => mins * 60) - now())));
    b := round(total * pts * 0.2 * left_s / (mins * 60));
    if b > 0 then perform public.cc_mb_award(p_session, p_pid, p_owner, 'bonus', b, 'completion'); update public.mb_state set bonus = b where session_id = p_session and owner_id = p_owner; end if;
  end if;
end $$;

create or replace function public.mb_open(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, null, false);
begin return public.cc_mb_view(p_session, (c->>'owner')::uuid); end $$;

-- ---------------------------------------------------------------- Match pairs: check the links the learner drew
create or replace function public.mb_check_pairs(p_session uuid, p_links jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, 'mpairs', true); s public.sessions; st public.mb_state; owner uuid := (c->>'owner')::uuid; pid uuid := (c->>'pid')::uuid; k jsonb; l text; r text; good int := 0; bad jsonb := '[]'; nbad int := 0; pbv jsonb; done_ jsonb; miss jsonb; diff text; tries int; total int; first_try boolean; fullp int; msg text; okm boolean;
begin
  if (c->>'blocked')::boolean then return public.cc_mb_view(p_session, owner); end if;
  select * into s from public.sessions where id = p_session; select * into st from public.mb_state where session_id = p_session and owner_id = owner;
  select key into k from public.session_keys where session_id = p_session and item_id = 'mb';
  if p_links is null or jsonb_typeof(p_links) <> 'object' or p_links = '{}'::jsonb then raise exception 'nothing_to_check'; end if;
  pbv := st.pub; done_ := pbv->'done'; miss := pbv->'miss'; diff := s.snapshot #>> '{c,diff}'; tries := (s.snapshot #>> '{c,tries}')::int; total := (s.snapshot #>> '{c,total}')::int; fullp := (s.snapshot #>> '{c,pts}')::int;
  for l, r in select key, value #>> '{}' from jsonb_each(p_links) loop
    if not exists (select 1 from jsonb_array_elements(s.snapshot #> '{c,left}') x where x->>'id' = l) or not exists (select 1 from jsonb_array_elements(s.snapshot #> '{c,right}') x where x->>'id' = r) then raise exception 'invalid_link'; end if;
    if exists (select 1 from jsonb_array_elements(done_) d where d->>'l' = l) then raise exception 'invalid_link'; end if;
    if (k #>> array['map', l]) = r then
      good := good + 1; first_try := coalesce((miss->>l)::int, 0) = 0;
      done_ := done_ || jsonb_build_array(jsonb_build_object('l', l, 'r', r));
      perform public.cc_mb_award(p_session, pid, owner, l, case when first_try then fullp else ceil(fullp / 2.0)::int end);
    else bad := bad || to_jsonb(l); nbad := nbad + 1; miss := jsonb_set(miss, array[l], to_jsonb(coalesce((miss->>l)::int, 0) + 1)); end if;
  end loop;
  update public.mb_state set wrong = wrong + nbad, checks = checks + 1 where session_id = p_session and owner_id = owner;
  if jsonb_array_length(done_) >= total then msg := 'All pairs matched!'; okm := true;
  elsif nbad > 0 then okm := false; msg := (case when good > 0 then good || ' correct. ' else '' end) || case diff when 'easy' then 'Check the marked cards.' when 'normal' then nbad || (case when nbad = 1 then ' match is' else ' matches are' end) || ' not right.' else 'Some matches are not right.' end || ' Try again.';
  else okm := true; msg := good || ' correct!'; end if;
  update public.mb_state set pub = pub || jsonb_build_object('done', done_, 'miss', miss, 'bad', case when diff = 'easy' then bad else '[]'::jsonb end, 'msg', msg, 'ok', okm) where session_id = p_session and owner_id = owner;
  if jsonb_array_length(done_) >= total then perform public.cc_mb_finish(p_session, pid, owner);
  elsif tries > 0 and st.checks + 1 >= tries then update public.mb_state set out = true, finished_at = now() where session_id = p_session and owner_id = owner; end if;
  return public.cc_mb_view(p_session, owner);
end $$;

-- ---------------------------------------------------------------- Dominoes
create or replace function public.mb_place_tile(p_session uuid, p_tile text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, 'domino', true); s public.sessions; st public.mb_state; owner uuid := (c->>'owner')::uuid; pid uuid := (c->>'pid')::uuid; k jsonb; chain jsonb; nxt text; miss jsonb; diff text; fullp int; tries int; n int; m int; msg text;
begin
  if (c->>'blocked')::boolean then return public.cc_mb_view(p_session, owner); end if;
  select * into s from public.sessions where id = p_session; select * into st from public.mb_state where session_id = p_session and owner_id = owner;
  select key into k from public.session_keys where session_id = p_session and item_id = 'mb';
  chain := st.pub->'chain'; miss := st.pub->'miss'; diff := s.snapshot #>> '{c,diff}'; fullp := (s.snapshot #>> '{c,pts}')::int; tries := (s.snapshot #>> '{c,tries}')::int; n := jsonb_array_length(k->'order');
  if not exists (select 1 from jsonb_array_elements(s.snapshot #> '{c,tiles}') x where x->>'id' = p_tile) or chain ? p_tile then raise exception 'invalid_tile'; end if;
  nxt := k #>> array['order', jsonb_array_length(chain)::text];
  if nxt = p_tile then
    chain := chain || to_jsonb(p_tile);
    perform public.cc_mb_award(p_session, pid, owner, p_tile, case when coalesce((miss->>p_tile)::int, 0) = 0 then fullp else ceil(fullp / 2.0)::int end);
    update public.mb_state set pub = pub || jsonb_build_object('chain', chain, 'msg', 'Connected!', 'ok', true) where session_id = p_session and owner_id = owner;
    if jsonb_array_length(chain) >= n then perform public.cc_mb_finish(p_session, pid, owner); end if;
  else
    miss := jsonb_set(miss, array[p_tile], to_jsonb(coalesce((miss->>p_tile)::int, 0) + 1));
    msg := case when diff = 'challenging' then 'Not that one' else 'That tile does not fit here' end;
    update public.mb_state set wrong = wrong + 1, pub = pub || jsonb_build_object('miss', miss, 'msg', msg, 'ok', false) where session_id = p_session and owner_id = owner;
    if tries > 0 and st.wrong + 1 >= tries then update public.mb_state set out = true, finished_at = now() where session_id = p_session and owner_id = owner; end if;
  end if;
  return public.cc_mb_view(p_session, owner);
end $$;

-- ---------------------------------------------------------------- Sentence builder
create or replace function public.mb_check_sentence(p_session uuid, p_item text, p_slots jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, 'sbuild', true); s public.sessions; st public.mb_state; owner uuid := (c->>'owner')::uuid; pid uuid := (c->>'pid')::uuid; k jsonb; it jsonb; ss jsonb; att int; disp jsonb; ans jsonb; n int; got text; slots int[]; j int; bad jsonb := '[]'; nbad int := 0; diff text; fullp int; tries int; total int; msg text; pbv jsonb; all_done boolean; all_closed boolean; cur text; locked boolean := false;
begin
  if (c->>'blocked')::boolean then return public.cc_mb_view(p_session, owner); end if;
  select * into s from public.sessions where id = p_session; select * into st from public.mb_state where session_id = p_session and owner_id = owner;
  select key into k from public.session_keys where session_id = p_session and item_id = 'mb';
  pbv := st.pub; cur := pbv #>> array['order', pbv->>'cur'];
  if cur is distinct from p_item then raise exception 'not_current_sentence'; end if;
  it := k #> array['items', p_item]; disp := it->'disp'; ans := it->'ans'; n := jsonb_array_length(disp);
  ss := coalesce(pbv #> array['s', p_item], jsonb_build_object('att', 0, 'done', false, 'locked', false, 'shown', null, 'bad', '[]'::jsonb));
  if (ss->>'done')::boolean or (ss->>'locked')::boolean then raise exception 'sentence_closed'; end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) <> n then raise exception 'invalid_slots'; end if;
  select array_agg(v::int order by o) into slots from jsonb_array_elements_text(p_slots) with ordinality as t(v, o);
  if (select count(distinct v) from unnest(slots) v) <> n or exists (select 1 from unnest(slots) v where v < 0 or v >= n) then raise exception 'invalid_slots'; end if;
  diff := s.snapshot #>> '{c,diff}'; fullp := (s.snapshot #>> '{c,pts}')::int; tries := (s.snapshot #>> '{c,tries}')::int; total := (s.snapshot #>> '{c,total}')::int; att := (ss->>'att')::int + 1;
  select string_agg(disp->>(v), ' ' order by o) into got from unnest(slots) with ordinality as t(v, o);
  if public.cc_norm(got) = public.cc_norm((select string_agg(w.t, ' ') from jsonb_array_elements_text(ans) as w(t))) then
    ss := ss || jsonb_build_object('att', att, 'done', true, 'bad', '[]'::jsonb);
    perform public.cc_mb_award(p_session, pid, owner, p_item, case when att = 1 then fullp else ceil(fullp / 2.0)::int end);
    pbv := jsonb_set(pbv, array['s', p_item], ss) || jsonb_build_object('msg', 'Correct!', 'ok', true);
  else
    for j in 0..n - 1 loop if public.cc_norm(disp->>(slots[j + 1])) <> public.cc_norm(ans->>j) then bad := bad || to_jsonb(j); nbad := nbad + 1; end if; end loop;
    ss := ss || jsonb_build_object('att', att, 'bad', case when diff = 'easy' then bad else '[]'::jsonb end);
    msg := case diff when 'easy' then 'Not quite. Check the marked words.' when 'normal' then 'Not quite. ' || nbad || (case when nbad = 1 then ' word is' else ' words are' end) || ' in the wrong place.' else 'Not quite. Try again.' end;
    if tries > 0 and att >= tries then
      locked := true; ss := ss || jsonb_build_object('locked', true, 'shown', case when (s.snapshot #>> '{c,reveal}')::boolean then (select string_agg(w.t, ' ') from jsonb_array_elements_text(ans) as w(t)) else null end); msg := 'No attempts left for this sentence.';
    end if;
    pbv := jsonb_set(pbv, array['s', p_item], ss) || jsonb_build_object('msg', msg, 'ok', false);
    update public.mb_state set wrong = wrong + 1, checks = checks + 1 where session_id = p_session and owner_id = owner;
  end if;
  update public.mb_state set pub = pbv where session_id = p_session and owner_id = owner;
  select bool_and(coalesce((pbv #> array['s', x->>0, 'done'])::boolean, false)), bool_and(coalesce((pbv #> array['s', x->>0, 'done'])::boolean, false) or coalesce((pbv #> array['s', x->>0, 'locked'])::boolean, false))
    into all_done, all_closed from jsonb_array_elements(pbv->'order') x;
  if all_done then perform public.cc_mb_finish(p_session, pid, owner);
  elsif all_closed then update public.mb_state set out = true, finished_at = now() where session_id = p_session and owner_id = owner; end if;
  return public.cc_mb_view(p_session, owner);
end $$;

create or replace function public.mb_next_sentence(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, 'sbuild', true); owner uuid := (c->>'owner')::uuid; st public.mb_state; cur text; ss jsonb;
begin
  if (c->>'blocked')::boolean then return public.cc_mb_view(p_session, owner); end if;
  select * into st from public.mb_state where session_id = p_session and owner_id = owner;
  cur := st.pub #>> array['order', st.pub->>'cur']; ss := st.pub #> array['s', cur];
  if ss is null or not (coalesce((ss->>'done')::boolean, false) or coalesce((ss->>'locked')::boolean, false)) or (st.pub->>'cur')::int >= jsonb_array_length(st.pub->'order') - 1 then raise exception 'cannot_advance'; end if;
  update public.mb_state set pub = pub || jsonb_build_object('cur', (pub->>'cur')::int + 1, 'msg', '', 'ok', true) where session_id = p_session and owner_id = owner;
  return public.cc_mb_view(p_session, owner);
end $$;

-- ---------------------------------------------------------------- Sort it
create or replace function public.mb_sort(p_session uuid, p_item text, p_cat text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, 'sortit', true); s public.sessions; st public.mb_state; owner uuid := (c->>'owner')::uuid; pid uuid := (c->>'pid')::uuid; k jsonb; placed jsonb; miss jsonb; diff text; fullp int; tries int; total int; right_cat text; msg text; catname text; n_placed int;
begin
  if (c->>'blocked')::boolean then return public.cc_mb_view(p_session, owner); end if;
  select * into s from public.sessions where id = p_session; select * into st from public.mb_state where session_id = p_session and owner_id = owner;
  select key into k from public.session_keys where session_id = p_session and item_id = 'mb';
  placed := st.pub->'placed'; miss := st.pub->'miss'; diff := s.snapshot #>> '{c,diff}'; fullp := (s.snapshot #>> '{c,pts}')::int; tries := (s.snapshot #>> '{c,tries}')::int; total := (s.snapshot #>> '{c,total}')::int;
  right_cat := k #>> array['cat', p_item];
  if right_cat is null or not (placed ? p_cat) or exists (select 1 from jsonb_each(placed) e, jsonb_array_elements_text(e.value) v where v = p_item) then raise exception 'invalid_move'; end if;
  select x->>'name' into catname from jsonb_array_elements(s.snapshot #> '{c,cats}') x where x->>'id' = p_cat;
  if right_cat = p_cat then
    placed := jsonb_set(placed, array[p_cat], (placed->p_cat) || to_jsonb(p_item));
    perform public.cc_mb_award(p_session, pid, owner, p_item, case when coalesce((miss->>p_item)::int, 0) = 0 then fullp else ceil(fullp / 2.0)::int end);
    update public.mb_state set pub = pub || jsonb_build_object('placed', placed, 'msg', 'Correct!', 'ok', true, 'hint', null) where session_id = p_session and owner_id = owner;
    select coalesce(sum(jsonb_array_length(value)), 0) into n_placed from jsonb_each(placed);
    if n_placed >= total then perform public.cc_mb_finish(p_session, pid, owner); end if;
  else
    miss := jsonb_set(miss, array[p_item], to_jsonb(coalesce((miss->>p_item)::int, 0) + 1));
    msg := case when diff = 'challenging' then 'Not there' else 'Not in ' || coalesce(catname, 'that category') || '. Try another category.' end;
    update public.mb_state set wrong = wrong + 1, pub = pub || jsonb_build_object('miss', miss, 'msg', msg, 'ok', false, 'hint', case when diff = 'easy' then jsonb_build_object('item', p_item, 'cat', right_cat) else null end) where session_id = p_session and owner_id = owner;
    if tries > 0 and st.wrong + 1 >= tries then update public.mb_state set out = true, finished_at = now() where session_id = p_session and owner_id = owner; end if;
  end if;
  return public.cc_mb_view(p_session, owner);
end $$;

-- ---------------------------------------------------------------- Memory
create or replace function public.mb_flip(p_session uuid, p_index int) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.cc_mb_prelude(p_session, 'memory', true); s public.sessions; st public.mb_state; owner uuid := (c->>'owner')::uuid; pid uuid := (c->>'pid')::uuid; pbv jsonb; up jsonb; card jsonb; a jsonb; b jsonb; pr jsonb; tries int; fullp int; total int; matched jsonb;
begin
  if (c->>'blocked')::boolean then return public.cc_mb_view(p_session, owner); end if;
  select * into s from public.sessions where id = p_session; select * into st from public.mb_state where session_id = p_session and owner_id = owner;
  pbv := st.pub; tries := (s.snapshot #>> '{c,tries}')::int; fullp := (s.snapshot #>> '{c,pts}')::int; total := (pbv->>'total')::int;
  if p_index is null or p_index < 0 or p_index >= (pbv->>'ncards')::int then raise exception 'invalid_card'; end if;
  if (pbv->>'pend')::boolean then pbv := pbv || jsonb_build_object('up', '[]'::jsonb, 'pend', false); end if;
  up := pbv->'up'; card := st.sec #> array['cards', p_index::text];
  if exists (select 1 from jsonb_array_elements(pbv->'matched') m where m->>'p' = card->>'p') or exists (select 1 from jsonb_array_elements(up) u where (u->>'i')::int = p_index) then
    return public.cc_mb_view(p_session, owner); end if;
  up := up || jsonb_build_array(jsonb_build_object('i', p_index, 't', card->>'t', 'p', 'x'));
  if jsonb_array_length(up) = 2 then
    a := st.sec #> array['cards', (up #>> '{0,i}')]; b := st.sec #> array['cards', (up #>> '{1,i}')];
    if a->>'p' = b->>'p' then
      select x into pr from jsonb_array_elements(st.sec->'pairs') x where x->>'p' = a->>'p';
      matched := (pbv->'matched') || jsonb_build_array(jsonb_build_object('p', a->>'p', 'a', pr->>'a', 'b', pr->>'b'));
      perform public.cc_mb_award(p_session, pid, owner, a->>'p', fullp);
      pbv := pbv || jsonb_build_object('up', '[]'::jsonb, 'matched', matched, 'msg', 'Match!', 'ok', true);
    else
      pbv := pbv || jsonb_build_object('up', up, 'pend', true, 'miss', (pbv->>'miss')::int + 1, 'msg', 'Not a match', 'ok', false);
      update public.mb_state set wrong = wrong + 1 where session_id = p_session and owner_id = owner;
      if tries > 0 and (pbv->>'miss')::int >= tries then pbv := pbv || jsonb_build_object('up', '[]'::jsonb, 'pend', false); update public.mb_state set out = true, finished_at = now() where session_id = p_session and owner_id = owner; end if;
    end if;
  else pbv := pbv || jsonb_build_object('up', up); end if;
  update public.mb_state set pub = pbv where session_id = p_session and owner_id = owner;
  if jsonb_array_length(pbv->'matched') >= total then perform public.cc_mb_finish(p_session, pid, owner); end if;
  return public.cc_mb_view(p_session, owner);
end $$;

revoke all on function public.cc_jshuf(jsonb), public.cc_tok(), public.cc_norm(text), public.cc_mb_hide(), public.cc_mb_init(public.sessions, jsonb), public.cc_mb_view(uuid, uuid), public.cc_mb_prelude(uuid, text, boolean),
  public.cc_mb_award(uuid, uuid, uuid, text, int, text), public.cc_mb_finish(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.mb_open(uuid), public.mb_check_pairs(uuid, jsonb), public.mb_place_tile(uuid, text), public.mb_check_sentence(uuid, text, jsonb), public.mb_next_sentence(uuid), public.mb_sort(uuid, text, text), public.mb_flip(uuid, int) from public, anon;
grant execute on function public.mb_open(uuid), public.mb_check_pairs(uuid, jsonb), public.mb_place_tile(uuid, text), public.mb_check_sentence(uuid, text, jsonb), public.mb_next_sentence(uuid), public.mb_sort(uuid, text, text), public.mb_flip(uuid, int) to authenticated;

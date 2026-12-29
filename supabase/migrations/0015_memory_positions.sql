-- Memory: matched pairs also report the card positions (ix) so a reloaded board can show them face-up.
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
      matched := (pbv->'matched') || jsonb_build_array(jsonb_build_object('p', a->>'p', 'a', pr->>'a', 'b', pr->>'b', 'ix', jsonb_build_array((up #>> '{0,i}')::int, (up #>> '{1,i}')::int)));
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

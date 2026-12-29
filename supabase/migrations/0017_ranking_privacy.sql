-- Teacher switch for "show ranking to learners" during a live session (Answer & Check leaderboards).
-- Teachers always see the full ranking; this only changes what learners receive from get_leaderboard.
create or replace function public.set_ranking_visible(p_session uuid, p_visible boolean) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  update public.sessions set settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{set}', coalesce(settings->'set', '{}'::jsonb) || jsonb_build_object('lb', p_visible)) where id = s.id;
end $$;
revoke all on function public.set_ranking_visible(uuid, boolean) from public, anon;
grant execute on function public.set_ranking_visible(uuid, boolean) to authenticated;

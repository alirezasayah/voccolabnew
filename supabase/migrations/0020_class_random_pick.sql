-- 0020: class mode "Random learner". When a question opens in a class activity whose pm.class.pick is 'random',
-- the server chooses one joined learner (a real learner if there is one).
-- "teacher" pick keeps the previous behaviour: the spotlight is cleared and the teacher chooses with set_spotlight.
create or replace function public.cc_open_q(s public.sessions, idx int) returns void language plpgsql security definer set search_path = public as $$
declare t numeric := coalesce((s.settings #>> '{set,timer}')::numeric, 0); chosen uuid;
begin
  if s.mode = 'class' and coalesce(s.settings #>> '{pm,class,pick}', 'all') = 'random' then
    select p.id into chosen from public.participants p
      where p.session_id = s.id and p.status = 'joined' and not p.is_simulated
      order by random() limit 1;
    if chosen is null then select p.id into chosen from public.participants p where p.session_id = s.id and p.status = 'joined' order by random() limit 1; end if;
  end if;
  update public.sessions set current_index = idx, q_state = 'open', q_opened_at = now(),
    q_deadline = case when t > 0 then now() + make_interval(secs => t) else null end,
    runtime = case when chosen is not null then jsonb_set(runtime, '{spot}', to_jsonb(chosen::text)) when runtime ? 'spot' then runtime - 'spot' else runtime end
  where id = s.id;
  perform public.cc_log(s.id, 'question_opened', jsonb_build_object('index', idx));
end $$;

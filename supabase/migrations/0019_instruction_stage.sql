-- 0019: instruction cards stage. When an activity has instruction cards switched on (pre.inst.on), starting the session
-- opens the instruction stage (runtime.stage = 'pre') instead of opening question 1, so the question timer does not run
-- while the teacher is still presenting the instructions. The teacher moves on with go_to_question / set_runtime(stage 'act').
create or replace function public.start_session(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session); pre boolean;
begin
  if s.status <> 'lobby' then raise exception 'bad_state'; end if;
  pre := coalesce((s.snapshot #>> '{pre,inst,on}')::boolean, false);
  update public.sessions set status = 'live', started_at = now(),
    runtime = case when pre then runtime || jsonb_build_object('stage', 'pre', 'pre_i', 0) else runtime end where id = s.id;
  if not pre and s.family = 'answer_check' and coalesce(s.settings #>> '{set,mode}', 'speed') <> 'free' and public.cc_nq(s) > 0 then
    perform public.cc_open_q(s, 0);
  end if;
  perform public.cc_log(s.id, 'session_started');
end $$;

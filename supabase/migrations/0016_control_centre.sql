-- Live control centre: avatars, teacher messages and feedback, timer adjustment, and server-derived levels and badges.
-- Levels and badges are computed from the learner's own recorded points and answers (same anonymous account = same phone/browser).
-- Nothing here changes scoring. Feedback messages never change points.

-- ------------------------------------------------------------ avatars
alter table public.participants add column if not exists avatar text check (avatar is null or char_length(avatar) <= 8);
create or replace function public.cc_avatars() returns text[] language sql immutable as $$
  select array['🦊','🐼','🐯','🦁','🐸','🐙','🦄','🐢','🐧','🦉','🐬','🦋','🐝','🐳','🦒','🐨','🐰','🦖','🐞','🦜','🐻','🐮','🐵','🦈'] $$;
create or replace function public.set_avatar(p_session uuid, p_avatar text) returns void language plpgsql security definer set search_path = public as $$
declare pid uuid := public.my_participant(p_session);
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  if not (p_avatar = any (public.cc_avatars())) then raise exception 'invalid_avatar'; end if;
  update public.participants set avatar = p_avatar where id = pid;
end $$;

-- ------------------------------------------------------------ messages (announcements and feedback)
create table if not exists public.session_messages (
  id bigserial primary key,
  session_id uuid not null references public.sessions(id) on delete cascade,
  to_participant uuid references public.participants(id) on delete cascade,   -- null = whole class
  kind text not null check (kind in ('announce','positive','corrective','custom')),
  body text not null check (char_length(btrim(body)) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table public.session_messages enable row level security;
revoke all on public.session_messages from public, anon, authenticated;
grant select on public.session_messages to authenticated;
create policy session_messages_teacher on public.session_messages for select to authenticated using (public.owns_session(session_id));

create or replace function public.send_message(p_session uuid, p_to uuid, p_kind text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if s.status = 'ended' then raise exception 'session_not_live'; end if;
  if p_to is not null and not exists (select 1 from public.participants where id = p_to and session_id = s.id and status = 'joined') then raise exception 'participant_not_found'; end if;
  if (select count(*) from public.session_messages where session_id = s.id and created_at > now() - interval '1 minute') >= 30 then raise exception 'too_many_messages'; end if;
  insert into public.session_messages(session_id, to_participant, kind, body) values (s.id, p_to, p_kind, btrim(p_body));
end $$;

-- A learner sees messages sent to the class or to them, newest first (last 20, last 10 minutes).
create or replace function public.my_messages(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid := public.my_participant(p_session);
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'body', body, 'private', to_participant is not null, 'at', created_at) order by id desc)
    from (select * from public.session_messages where session_id = p_session and (to_participant is null or to_participant = pid) and created_at > now() - interval '10 minutes' order by id desc limit 20) m), '[]'::jsonb);
end $$;

-- ------------------------------------------------------------ timer adjustment (open question only)
create or replace function public.adjust_timer(p_session uuid, p_seconds int) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if p_seconds not between -600 and 600 then raise exception 'invalid_seconds'; end if;
  if s.status <> 'live' or s.q_state <> 'open' or s.q_deadline is null then raise exception 'no_running_timer'; end if;
  update public.sessions set q_deadline = greatest(now() + interval '5 seconds', q_deadline + make_interval(secs => p_seconds)) where id = s.id;
end $$;

-- ------------------------------------------------------------ leaderboard now carries the avatar
create or replace function public.get_leaderboard(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); teacher boolean := public.owns_session(p_session); free boolean; rows jsonb;
begin
  if pid is null and not teacher then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if not teacher and coalesce((s.settings #>> '{set,lb}')::boolean, true) = false then
    return jsonb_build_object('visible', false, 'rows', '[]'::jsonb);
  end if;
  free := coalesce(s.settings #>> '{set,mode}', 'speed') = 'free';
  select coalesce(jsonb_agg(r order by (r->>'rank')::int, r->>'name'), '[]'::jsonb) into rows from (
    select jsonb_build_object('participant', id, 'name', display_name, 'avatar', avatar, 'points', pts, 'rank', rank() over (order by pts desc)) r from (
      select p.id, p.display_name, p.avatar, coalesce((select sum(e.points) from public.score_events e where e.session_id = s.id and e.participant_id = p.id
          and (teacher or free or e.kind not in ('answer','speed_bonus') or s.revealed ? split_part(e.ref, ':', 2))), 0) pts
      from public.participants p where p.session_id = s.id and p.status = 'joined') t) u;
  return jsonb_build_object('visible', true, 'rows', rows);
end $$;

-- ------------------------------------------------------------ levels and badges
create or replace function public.my_progression() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); lifetime int; bal int; done int; corr int; wrong int; streak int; perfect boolean; team boolean; lvl int := 1; badges text[] := '{}';
  th int[] := array[0,100,250,500,900,1500,2400,3600,5200,7200]; nm text[] := array['Rookie','Explorer','Challenger','Contender','Specialist','Veteran','Expert','Master','Champion','Legend'];
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select coalesce(sum(e.points) filter (where e.points > 0), 0), coalesce(sum(e.points), 0) into lifetime, bal
    from public.score_events e join public.participants p on p.id = e.participant_id where p.user_id = uid;
  select count(*) into done from public.participants p join public.sessions s on s.id = p.session_id
    where p.user_id = uid and s.status = 'ended' and (exists (select 1 from public.submissions x where x.participant_id = p.id) or exists (select 1 from public.score_events e where e.participant_id = p.id and e.points > 0));
  select count(*) filter (where x.is_correct), count(*) filter (where x.is_correct = false) into corr, wrong
    from public.submissions x join public.participants p on p.id = x.participant_id where p.user_id = uid;
  select coalesce(max(n), 0) into streak from (
    select count(*) n from (
      select x.is_correct, row_number() over (order by x.submitted_at, x.id) - row_number() over (partition by x.is_correct order by x.submitted_at, x.id) g
      from public.submissions x join public.participants p on p.id = x.participant_id where p.user_id = uid and x.is_correct is not null) t
    where is_correct group by g) z;
  select exists (select 1 from public.participants p join public.sessions s on s.id = p.session_id
    where p.user_id = uid and s.status = 'ended' and s.family = 'answer_check' and jsonb_array_length(coalesce(s.snapshot #> '{c,qs}', '[]'::jsonb)) > 0
      and (select count(*) from public.submissions x where x.participant_id = p.id and x.is_correct is true) = jsonb_array_length(s.snapshot #> '{c,qs}')
      and not exists (select 1 from public.submissions x where x.participant_id = p.id and x.is_correct is not true)) into perfect;
  select exists (select 1 from public.participants p join public.sessions s on s.id = p.session_id join public.group_members gm on gm.participant_id = p.id
    where p.user_id = uid and s.status = 'ended' and (exists (select 1 from public.submissions x where x.participant_id = p.id) or exists (select 1 from public.score_events e where e.participant_id = p.id and e.points > 0))) into team;
  for i in 1..10 loop if lifetime >= th[i] then lvl := i; end if; end loop;
  if done >= 1 then badges := array_append(badges, 'first_challenge'); end if; if done >= 10 then badges := array_append(badges, 'regular_player'); end if; if done >= 50 then badges := array_append(badges, 'dedicated_player'); end if;
  if corr >= 1 then badges := array_append(badges, 'first_success'); end if; if corr >= 10 then badges := array_append(badges, 'sharp_mind'); end if; if corr >= 50 then badges := array_append(badges, 'precision'); end if;
  if streak >= 3 then badges := array_append(badges, 'on_a_roll'); end if; if streak >= 5 then badges := array_append(badges, 'unstoppable'); end if;
  if perfect then badges := array_append(badges, 'perfect_round'); end if; if team then badges := array_append(badges, 'team_player'); end if;
  return jsonb_build_object('lifetime', lifetime, 'balance', bal, 'level', lvl, 'level_name', nm[lvl], 'next_at', case when lvl < 10 then th[lvl + 1] else null end, 'this_at', th[lvl],
    'done', done, 'correct', corr, 'wrong', wrong, 'best_streak', streak, 'badges', to_jsonb(badges));
end $$;

revoke all on function public.cc_avatars() from public, anon, authenticated;
revoke all on function public.set_avatar(uuid, text), public.send_message(uuid, uuid, text, text), public.my_messages(uuid), public.adjust_timer(uuid, int), public.my_progression() from public, anon;
grant execute on function public.set_avatar(uuid, text), public.send_message(uuid, uuid, text, text), public.my_messages(uuid), public.adjust_timer(uuid, int), public.my_progression() to authenticated;

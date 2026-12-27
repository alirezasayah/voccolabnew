-- 0009: classroom-simulation flags + board moderation (approve, move).
-- Simulated learners are ordinary anonymous users that call the same functions as real learners; this only LABELS them
-- so reports and analytics can exclude them. Nothing here changes grading or scoring.

alter table public.sessions add column if not exists is_simulation boolean not null default false;
alter table public.participants add column if not exists is_simulated boolean not null default false;
create index if not exists sessions_real_idx on public.sessions(teacher_id, created_at desc) where not is_simulation;

-- Teacher marks a session as a simulation (only before it starts).
create or replace function public.set_session_simulation(p_session uuid, p_flag boolean) returns void language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session);
begin
  if s.status <> 'lobby' then raise exception 'bad_state'; end if;
  update public.sessions set is_simulation = p_flag where id = s.id;
  perform public.cc_log(s.id, 'simulation_flag', jsonb_build_object('on', p_flag));
end $$;

-- Teacher labels virtual learners. Only allowed in a session already flagged as a simulation.
create or replace function public.mark_simulated(p_session uuid, p_participants uuid[]) returns int language plpgsql security definer set search_path = public as $$
declare s public.sessions := public.cc_session_for_teacher(p_session); n int;
begin
  if not s.is_simulation then raise exception 'not_a_simulation_session'; end if;
  update public.participants set is_simulated = true where session_id = s.id and id = any(p_participants);
  get diagnostics n = row_count;
  return n;
end $$;

-- Board moderation. Approval: teacher only. Move: teacher, or a learner moving their own idea when the board allows it.
create or replace function public.board_approve_item(p_item uuid, p_approved boolean) returns void language plpgsql security definer set search_path = public as $$
declare it public.board_items;
begin
  select * into it from public.board_items where id = p_item and deleted_at is null;
  if not found then raise exception 'item_not_found'; end if;
  if not public.owns_session(it.session_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.board_items set approved = p_approved where id = p_item;
end $$;

create or replace function public.board_move_item(p_item uuid, p_category text) returns void language plpgsql security definer set search_path = public as $$
declare it public.board_items; s public.sessions; pid uuid; perms jsonb;
begin
  select * into it from public.board_items where id = p_item and deleted_at is null;
  if not found then raise exception 'item_not_found'; end if;
  select * into s from public.sessions where id = it.session_id;
  pid := public.my_participant(it.session_id); perms := coalesce(s.settings->'board', '{}'::jsonb);
  if not public.owns_session(it.session_id) then
    if pid is null or it.author_id is distinct from pid or coalesce((perms->>'move')::boolean, true) = false then raise exception 'not_allowed' using errcode = '42501'; end if;
    if coalesce((s.runtime->>'board_locked')::boolean, false) then raise exception 'board_locked'; end if;
  end if;
  if p_category is not null and not exists (select 1 from jsonb_array_elements(s.snapshot #> '{c,cats}') c where c->>'id' = p_category) then raise exception 'invalid_category' using errcode = '22023'; end if;
  update public.board_items set category = p_category where id = p_item;
end $$;

revoke all on function public.set_session_simulation(uuid,boolean), public.mark_simulated(uuid,uuid[]), public.board_approve_item(uuid,boolean), public.board_move_item(uuid,text) from public, anon;
grant execute on function public.set_session_simulation(uuid,boolean), public.mark_simulated(uuid,uuid[]), public.board_approve_item(uuid,boolean), public.board_move_item(uuid,text) to authenticated;

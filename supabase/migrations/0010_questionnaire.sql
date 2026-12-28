-- Questionnaire (Exchange & Interview): each learner surveys classmates and records their answers.
-- Rows are private to the surveyor and the teacher. Validation lives here; the app only displays and collects.
create table public.survey_rows (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  surveyor_id uuid not null references public.participants(id) on delete cascade,
  respondent_id uuid not null references public.participants(id) on delete cascade,
  respondent_name text not null check (char_length(btrim(respondent_name)) between 1 and 40),
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, surveyor_id, respondent_id),
  check (surveyor_id <> respondent_id)
);
create index survey_rows_session_idx on public.survey_rows(session_id);
create trigger survey_rows_touch before update on public.survey_rows for each row execute function public.touch_updated_at();
alter table public.survey_rows enable row level security;
grant select on public.survey_rows to authenticated;
create policy survey_select on public.survey_rows for select to authenticated
  using (public.owns_session(session_id) or surveyor_id = public.my_participant(session_id));

create or replace function public.survey_save_row(p_session uuid, p_respondent uuid, p_answers jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare s public.sessions; pid uuid := public.my_participant(p_session); resp_max int; n int; rname text; q jsonb; k text; v jsonb; qs jsonb; t text; opts text[]; existing uuid; out_id uuid; clean jsonb := '{}'::jsonb; el jsonb;
begin
  if pid is null then raise exception 'not_in_session' using errcode = '42501'; end if;
  select * into s from public.sessions where id = p_session;
  if s.format <> 'questionnaire' or s.family <> 'exchange_interview' then raise exception 'not_a_questionnaire'; end if;
  if s.status <> 'live' then raise exception 'session_not_live'; end if;
  if p_respondent = pid then raise exception 'invalid_respondent'; end if;
  select display_name into rname from public.participants where id = p_respondent and session_id = s.id and status = 'joined';
  if rname is null then raise exception 'invalid_respondent'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then raise exception 'invalid_answers'; end if;
  qs := coalesce(s.snapshot #> '{c,qs}', '[]'::jsonb);
  for k, v in select * from jsonb_each(p_answers) loop
    select x into q from jsonb_array_elements(qs) x where x->>'id' = k;
    if q is null then raise exception 'unknown_question'; end if;
    t := coalesce(q->>'type', 'text');
    if t in ('text') then
      if jsonb_typeof(v) <> 'string' or char_length(btrim(v #>> '{}')) not between 1 and 300 then raise exception 'invalid_answer'; end if;
      clean := clean || jsonb_build_object(k, btrim(v #>> '{}'));
    elsif t = 'number' then
      if jsonb_typeof(v) not in ('string','number') or (v #>> '{}') !~ '^-?[0-9]{1,12}(\.[0-9]{1,6})?$' then raise exception 'invalid_answer'; end if;
      clean := clean || jsonb_build_object(k, v #>> '{}');
    elsif t = 'yesno' then
      if (v #>> '{}') not in ('yes','no') then raise exception 'invalid_answer'; end if;
      clean := clean || jsonb_build_object(k, v #>> '{}');
    elsif t = 'choice' then
      select array_agg(btrim(o)) into opts from unnest(string_to_array(coalesce(q->>'opts',''), ',')) o where btrim(o) <> '';
      if jsonb_typeof(v) <> 'string' or not ((v #>> '{}') = any(coalesce(opts, '{}'))) then raise exception 'invalid_answer'; end if;
      clean := clean || jsonb_build_object(k, v #>> '{}');
    elsif t = 'multi' then
      select array_agg(btrim(o)) into opts from unnest(string_to_array(coalesce(q->>'opts',''), ',')) o where btrim(o) <> '';
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) = 0 then raise exception 'invalid_answer'; end if;
      for el in select * from jsonb_array_elements(v) loop
        if jsonb_typeof(el) <> 'string' or not ((el #>> '{}') = any(coalesce(opts, '{}'))) then raise exception 'invalid_answer'; end if;
      end loop;
      clean := clean || jsonb_build_object(k, v);
    else raise exception 'invalid_answer'; end if;
  end loop;
  resp_max := greatest(1, least(coalesce((s.snapshot #>> '{c,resp}')::int, 1), 10));
  select id into existing from public.survey_rows where session_id = s.id and surveyor_id = pid and respondent_id = p_respondent;
  if existing is null then
    select count(*) into n from public.survey_rows where session_id = s.id and surveyor_id = pid;
    if n >= resp_max then raise exception 'too_many_respondents'; end if;
    insert into public.survey_rows(session_id, surveyor_id, respondent_id, respondent_name, answers) values (s.id, pid, p_respondent, rname, clean) returning id into out_id;
  else
    update public.survey_rows set answers = clean where id = existing; out_id := existing;
  end if;
  return out_id;
end $$;

create or replace function public.survey_delete_row(p_row uuid) returns void language plpgsql security definer set search_path = public as $$
declare r public.survey_rows; st text;
begin
  select * into r from public.survey_rows where id = p_row;
  if not found then raise exception 'row_not_found'; end if;
  if r.surveyor_id is distinct from public.my_participant(r.session_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select status into st from public.sessions where id = r.session_id;
  if st <> 'live' then raise exception 'session_not_live'; end if;
  delete from public.survey_rows where id = p_row;
end $$;

revoke all on function public.survey_save_row(uuid,uuid,jsonb), public.survey_delete_row(uuid) from public, anon;
grant execute on function public.survey_save_row(uuid,uuid,jsonb), public.survey_delete_row(uuid) to authenticated;
do $$ begin alter publication supabase_realtime add table public.survey_rows; exception when others then null; end $$;

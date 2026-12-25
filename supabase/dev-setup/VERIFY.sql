-- CLASS CONTEST: VERIFY SCHEMA (read-only). Run in the SQL Editor after APPLY_ALL.sql. Paste the whole result grid back.
with t as (select unnest(array['activities','activity_versions','board_items','class_members','classes','group_members','groups','join_attempts','lesson_runs','lessons','participants','profiles','score_events','session_events','session_keys','sessions','submissions']) as name),
f as (select unnest(array['asset_visible_to_learner','award_points','board_add_item','board_delete_item','board_edit_item','cc_assert_teacher','cc_bnorm','cc_close_q','cc_grade','cc_has_answer','cc_launchable','cc_log','cc_match','cc_new_code','cc_nq','cc_open_q','cc_pnum','cc_ptime','cc_qid','cc_session_for_teacher','cc_set','cc_strip_keys','cc_tick','cc_validate_activity','cc_validate_lesson','close_question','create_session','duplicate_lesson','end_lesson_run','end_session','get_leaderboard','get_my_state','get_reveals','go_to_question','handle_new_user','heartbeat','in_group','in_session','is_teacher','join_session','lock_session','my_participant','owns_session','raise_hand','record_lesson_stage','remove_participant','reveal_question','save_activity','save_lesson','seed_demo_activities','set_groups','set_lesson_status','set_runtime','set_spotlight','start_lesson_run','start_session','submit_answer','touch_updated_at']) as name),
checks as (
 select 1 as n, 'tables exist ('||count(*)||'/17)' as check_name, count(*)=17 as ok,
   coalesce((select string_agg(t.name,', ') from t where not exists (select 1 from pg_tables p where p.schemaname='public' and p.tablename=t.name)),'') as detail
   from t where exists (select 1 from pg_tables p where p.schemaname='public' and p.tablename=t.name)
 union all
 select 2, 'row level security on for every table', count(*)=0, coalesce(string_agg(t.name,', '),'')
   from t join pg_class c on c.relname=t.name and c.relnamespace='public'::regnamespace where not c.relrowsecurity
 union all
 select 3, 'every table has a policy (join_attempts intentionally has none = deny-all to clients, used only by SECURITY DEFINER functions)', count(*)=0, coalesce(string_agg(t.name,', '),'')
   from t where t.name<>'join_attempts' and not exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=t.name)
 union all
 select 4, 'RPC/helper functions exist', count(*)=0, coalesce(string_agg(f.name,', '),'')
   from f where not exists (select 1 from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=f.name)
 union all
 select 5, 'SECURITY DEFINER functions pin search_path', count(*)=0, coalesce(string_agg(p.proname,', '),'')
   from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef and p.proname in (select name from f) and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) x where x like 'search_path=%'))
 union all
 select 6, 'seed_demo_activities not callable by anon/authenticated', not (has_function_privilege('anon','public.seed_demo_activities(uuid)','execute') or has_function_privilege('authenticated','public.seed_demo_activities(uuid)','execute')), ''
 union all
 select 7, 'pgcrypto available', exists (select 1 from pg_extension where extname='pgcrypto'), ''
 union all
 select 8, 'activity-assets storage bucket exists', exists (select 1 from storage.buckets where id='activity-assets'), ''
 union all
 select 9, 'realtime publication includes session tables', (select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('sessions','participants','submissions','score_events','board_items','groups','group_members'))=7,
   (select coalesce(string_agg(tablename,', '),'(none)') from pg_publication_tables where pubname='supabase_realtime' and schemaname='public')
)
select n, check_name, case when ok then 'PASS' else 'FAIL' end as result, detail from checks order by n;
-- Also run separately (needs a signed-in teacher, so do it from the app later): select public.cc_new_code();  -- expect a 6-digit text
select 'cc_new_code() sample' as check_name, public.cc_new_code() as value;  -- expect 6 digits (the migration 0008 fix); runs as the SQL Editor role

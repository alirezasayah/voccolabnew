\set ON_ERROR_STOP on
insert into auth.users(id,is_anonymous) values ('00000000-0000-0000-0000-0000000000e1',false);
select public.seed_demo_activities('00000000-0000-0000-0000-0000000000e1') as created \gset
\echo SEED created :created
do $$ begin
  if (select count(*) from activities where owner_id='00000000-0000-0000-0000-0000000000e1') < 5 then raise exception 'seed failed'; end if;
  if public.seed_demo_activities('00000000-0000-0000-0000-0000000000e1') <> 0 then raise exception 'seed is not idempotent'; end if;
  if exists (select 1 from activities a join activity_versions v on v.activity_id=a.id and a.family='answer_check' and cardinality(public.cc_validate_activity(a.family,a.format,v.content))>0) then raise exception 'seeded quiz fails validation'; end if;
  set role authenticated; perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000e1"}',false);
  begin perform public.seed_demo_activities('00000000-0000-0000-0000-0000000000e1'); raise exception 'client could call seed'; exception when insufficient_privilege then null; end;
  reset role;
end $$;
\echo SEED OK

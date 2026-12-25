-- Only meaningful when the plain-PostgreSQL compat layer was applied (COMPAT=compat/plain_postgres.sql); skipped quietly otherwise.
do $$ begin
  if not exists (select from information_schema.columns where table_schema='auth' and table_name='users' and column_name='password_hash') then
    raise notice 'COMPAT TEST SKIPPED (stub in use)'; return; end if;
  insert into auth.users(id,email,password_hash,raw_user_meta_data) values ('00000000-0000-0000-0000-00000000c001','c1@x.test','$argon2id$v=19$m=19456,t=2,p=1$x$y','{"display_name":"Compat T"}');
  if not exists (select 1 from public.profiles where id='00000000-0000-0000-0000-00000000c001' and display_name='Compat T') then raise exception 'C1 profile not created for a registered user'; end if;
  begin insert into auth.users(email) values ('C1@X.TEST'); raise exception 'C2 duplicate email accepted'; exception when unique_violation then null; end;
  insert into auth.users(id,is_anonymous) values ('00000000-0000-0000-0000-00000000c002', true);
  if exists (select 1 from public.profiles where id='00000000-0000-0000-0000-00000000c002') then raise exception 'C3 guest got a profile'; end if;
  insert into auth.sessions(user_id,token_hash,expires_at) values ('00000000-0000-0000-0000-00000000c001', repeat('a',64), now()+interval '1 day');
  set role authenticated;
  begin perform 1 from auth.users; raise exception 'C4 API role can read auth.users'; exception when insufficient_privilege then null; end;
  begin perform 1 from auth.sessions; raise exception 'C5 API role can read auth.sessions'; exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'COMPAT OK: profile trigger, unique email, no guest profile, hashes and sessions hidden from API roles';
end $$;

-- 0008: join-code generation must find pgcrypto on Supabase, where extensions live in the "extensions" schema.
-- Reconstructed from the problem Bolt reported (gen_random_bytes not found). Idempotent. If Bolt's own 0008 exists in the
-- Bolt Database project, reconcile it with this file (see docs/PHASE2_ARCHITECTURE.md section 4) before applying anywhere.
create extension if not exists pgcrypto;
create or replace function public.cc_new_code() returns text language plpgsql security definer set search_path = public, extensions as $$
declare c text; n int := 0; b bytea;
begin
  loop
    b := gen_random_bytes(4);
    c := lpad(((get_byte(b,0)::bigint*16777216 + get_byte(b,1)*65536 + get_byte(b,2)*256 + get_byte(b,3)) % 900000 + 100000)::text, 6, '0');
    exit when not exists (select 1 from public.sessions where join_code = c and status <> 'ended');
    n := n + 1; if n > 50 then raise exception 'no_free_code'; end if;
  end loop;
  return c;
end $$;

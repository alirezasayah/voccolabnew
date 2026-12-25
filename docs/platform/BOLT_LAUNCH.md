# BOLT.NEW LAUNCH INSTRUCTIONS
Status: **untested in Bolt.new.** These steps are the intended path; the first build may need fixes (KL-01).

1. **Supabase project** (supabase.com, new project). Note URL and anon key.
2. **Auth settings**: Authentication → Providers → enable *Anonymous sign-ins* (required for learners). Enable Email provider for teachers. Decide on sign-ups (U-02): disable public sign-ups and create teacher users manually, or accept that any registered email becomes a teacher. Turn on captcha for anonymous sign-ins if available on your plan.
3. **Database**: SQL editor → run `supabase/migrations/0001` … `0006` in order. Do **not** run `supabase/tests/00_supabase_stub.sql`.
4. **Realtime**: confirm tables in publication `supabase_realtime` (0005 adds them; check Database → Replication).
5. **Bolt.new**: import/upload this folder. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Bolt's environment/.env (see ENVIRONMENT.md).
6. Run `npm install`, then `npm run build`. Fix any TypeScript/runtime errors (expected: first real compile has never happened). Then `npm run dev`.
7. Create a teacher user (Auth → Users). Optional demo content: in SQL editor run `select public.seed_demo_activities('<teacher-user-uuid>');`
8. Smoke test per `docs/TESTING_AND_ACCEPTANCE.md` using two real browsers/devices.

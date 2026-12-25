# Dev project setup (Supabase DEVELOPMENT project only)
1. Dashboard > Authentication > Providers: enable **Anonymous sign-ins**. Email provider on (decide confirmation policy).
2. SQL Editor > New query > paste `APPLY_ALL.sql` > Run (empty project, run once).
3. New query > paste `VERIFY.sql` > Run. Send me the full result grid. Every row must say PASS and the `cc_new_code()` sample must be 6 digits.
4. Never put the service_role key, database password or OpenAI key in chat, code or GitHub. OpenAI key later: `supabase secrets set OPENAI_API_KEY=...` on your own computer.
App env (`.env.local`, gitignored): `VITE_SUPABASE_URL=https://ourdjkjwwxmgdoftmeqa.supabase.co`  `VITE_SUPABASE_ANON_KEY=<publishable/anon key>`

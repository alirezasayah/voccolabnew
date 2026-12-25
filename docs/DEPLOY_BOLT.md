> **Routes changed (integration branch).** The classroom prototype this document describes is now served at `/prototype/` (teacher) and `/prototype/?join` (students). `/` is the production application. See docs/INTEGRATION_STATUS.md.

# Deploy with Bolt.new / Netlify (static) + Supabase Realtime

Static hosts cannot run `server.js`, so phones and teacher talk through **Supabase Realtime Broadcast**. No tables, no SQL, no auth are needed.

1. Supabase project -> Project Settings -> API: copy the **Project URL** and the **anon public key** (the anon key is meant to be public; never use the service_role key).
2. Edit `public/config.js`:
```js
window.CC_CONFIG = { transport: 'supabase', maxLearners: 30,
  supabaseUrl: 'https://YOURREF.supabase.co', supabaseAnonKey: 'YOUR-ANON-KEY' };
```
3. Deploy the **project folder** with the build output in `public/` as the publish directory (`netlify.toml` already says so). `public/index.html` is already built; run `npm run build` only if you changed the prototype.
4. Realtime must be enabled for the project (default). The page loads `@supabase/supabase-js` from cdn.jsdelivr.net.
5. Serve it over **HTTPS** (Netlify does). Encryption between teacher and phones needs a secure context.

What is verified: the adapter and encryption against a *fake* supabase client (tests/e2e-supabase-adapter.cjs). **Not verified: a real Supabase project.** First real test: one teacher tab + two phones, then the quiz. If phones show "No class found", check the URL/key in `config.js` and the browser console.
Known Supabase limits to watch: message size (very large pictures inside activities can exceed the broadcast payload limit) and rate limits on the free plan.

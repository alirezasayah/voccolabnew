# Message to give Bolt.new

Paste this after importing the repository.

---
This project is COMPLETE. Do not rebuild, rewrite, restyle or "improve" any screen or logic. `src-prototype/class-contest.html` is the approved app and `public/live.js` is the finished live layer. Do not touch them.

Your only jobs:
1. Run `npm run build` and confirm `public/index.html` is produced without errors.
2. Run the app (`node server.js`) and open `/` to confirm the teacher page loads. If the preview supports a second tab, open `/?join` too.
3. Deploy. If the host runs Node and allows long-lived connections, deploy `server.js` as is (see docs/DEPLOY_NODE.md). If it is static-only, follow docs/DEPLOY_BOLT.md (Supabase Realtime transport) and ask me for the Supabase URL and anon key. Never invent keys, and never put the service_role key anywhere.
4. Tell me the final teacher URL and student URL (`.../?join`).
5. Report exactly what you ran and what you could not test. Do not call it production-ready.
Do not add a database, accounts, or a different realtime system. Do not change tests or documentation to hide failures.
---

## Hosted mode (preferred) — extra instruction for Bolt
Run with `CC_HOSTED=1`, `CC_TEACHERS="<name>:<key>"` (ask me for the names and keys; do not invent them), `CC_PUBLIC_URL=<public https address>`, and a persistent folder for `CC_DATA_DIR`. This mode needs Chromium on the server (see docs/DEPLOY_HOSTED.md and the Dockerfile). If your platform cannot run Chromium or a long-lived Node process, say so plainly and do not substitute another design; I will use a VPS/Docker host instead.

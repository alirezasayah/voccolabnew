# Message to give Bolt.new

Paste this after importing the repository (branch `integration/real-app`, or `main` once it is merged).

---
This repository contains TWO applications. Do not merge them, do not replace one with the other, and do not rewrite either.

1. **The production application** (React + Vite) is the entry point. Its source is `src/`, its page is `index.html`, and it is served at `/`. Develop and deploy this one. Use `npm run dev` for development and `npm run build` for the production build (it type-checks first).
2. **The classroom prototype** is served only at `/prototype/`. Its files are `src-prototype/`, `public/`, `build/`, `server.js` (relay) and `tests/`. It is a reference and test environment. Do not delete it, restyle it, or "fix" it. Do not make `/` show it.

Rules:
- If the backend or database is unreachable, `/` must show the connection error (`src/app/ConnectionGate.tsx`). Never fall back to the prototype, never show cached data, and never add a placeholder login.
- The backend target is Node.js + PostgreSQL 16 on ArvanCloud. Do not add a dependency on Supabase Cloud. Grading, validation and the other existing logic stay in the PostgreSQL functions in `supabase/migrations`; do not rewrite them in JavaScript.
- Secrets (database URL, session secrets, API keys) are server-side environment variables only. The browser gets only `VITE_API_URL` (optional, same origin by default). No service keys anywhere in `src/`.
- Read `docs/INTEGRATION_STATUS.md` first. It lists what is implemented, partial and missing. Do not describe missing parts (authentication, the Node API, live sessions, multi-device sync) as working.
- Migration `0008` is **reconstructed** and has not been compared with Bolt's own file. If you have your own 0008, do not apply either; send it to the owner for comparison.

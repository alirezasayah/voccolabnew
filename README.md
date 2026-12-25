# VOCCO Lab

> **Two applications live in this repository.**
> - **`/` is the production application** (React, in `src/`). It needs the Node.js server and PostgreSQL. If they are not reachable it shows a connection error. It never shows the prototype.
> - **`/prototype/` is the approved classroom prototype** (everything described below). It runs in the teacher's browser, stores data only in that browser, and has no accounts or database.
>
> What works and what does not: see **docs/INTEGRATION_STATUS.md**. Authentication, the Node API, live sessions on the production app and multi-device synchronisation are **not implemented**.

```
npm run build:prototype   # rebuild public/index.html from src-prototype/ (was `npm run build`)
npm run build             # type-check + build the production app into dist/
npm start                 # server: / = production app (dist/), /prototype/ = prototype, /api/health, /relay/*
npm run dev               # Vite dev server for the production app (also serves /prototype/ static files)
```

Everything below this line describes the **prototype**. Where it says `/` or `/?join`, read `/prototype/` and `/prototype/?join`.

---

# Class Contest Live (the prototype, at /prototype/)

The **approved Class Contest prototype**, unchanged, running with **real student phones**.

- The teacher opens the app on a computer. The prototype's own logic runs the class there (grading, groups, timers, Control Center, results).
- Students open `https://YOUR-HOST/?join`, type the 6-digit code, and play. Each phone is a thin screen that shows what the teacher's page renders for that learner and sends taps/typing back.
- A tiny relay (`server.js`, no dependencies) or Supabase Realtime carries the messages. Nothing is stored on the server.

```
node server.js          # http://localhost:8080  (teacher)   and   http://localhost:8080/?join  (students)
```

| Read this | For |
|---|---|
| docs/TEACHER_QUICKSTART.md | running a class |
| docs/DEPLOY_NODE.md | your own server / school LAN (recommended) |
| docs/DEPLOY_BOLT.md | Bolt.new / Netlify (static) + Supabase Realtime |
| docs/BOLT_PROMPT.md | the exact message to give Bolt (it must NOT rebuild anything) |
| docs/ARCHITECTURE.md | how it works |
| docs/TEST_REPORT.md | what was tested, with numbers |
| docs/KNOWN_LIMITATIONS.md | read before a real class |

Layout: `src-prototype/class-contest.html` (the approved prototype, untouched except one documented patch), `public/live.js` (live layer), `server.js` (static + relay), `build/make-index.cjs` (builds `public/index.html`), `tests/` (end-to-end suites).
Rebuild after changing the prototype: `npm run build`.

## Current status
Working in the browser prototype and tested on emulated phones: five activity systems (Discuss & Decide and Describe & Guess are placeholders pending specs), guest-style joining by code or link, the redesigned student screens, branding, levels/badges/Trophy Room, shared teacher pointer. **Not built:** accounts, passwords, rosters, history (see `docs/USER_AUTHENTICATION_AND_IDENTITY.md`, a proposal awaiting approval), QR codes, any ArvanCloud deployment. See `docs/PROTOTYPE_AND_PRODUCTION_PARITY.md`.

## Progression and Trophy Room
Learners earn levels (1-10) from lifetime coins and badges for verified achievements (participation, accuracy, streaks, teamwork). Open the player card (tap your avatar) to see your level and the Trophy Room. Progress is stored on the phone per name. Details and limits: `docs/GAMIFICATION.md`; branding status: `docs/BRANDING.md`.

## Two modes
* **Hosted (recommended, no teacher-tab limits):** `CC_HOSTED=1 CC_TEACHERS="name:key" node server.js`; teacher at `/t/`. See docs/DEPLOY_HOSTED.md. Needs a server that can run Chromium (Dockerfile included).
* **Classic:** `node server.js`; teacher uses `/` directly; the teacher's tab is the authority (see KNOWN_LIMITATIONS.md).

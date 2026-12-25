# Bolt.new handoff (what to port, exactly)

Source of truth: this repository (`public/`, `server.js`, `build/make-index.cjs`). The built page `public/index.html` is generated; edit sources, not it. Do not rebuild features; port behaviour.

1. **Student screens**: `public/live.js` (`showJoin`, `showIdle`, `openSettings`, name step in `build/make-index.cjs` `phJoin`), copy and flow in `docs/STUDENT_EXPERIENCE.md`. Acceptance: tests J1-J14 in `tests/e2e-student-cursor.cjs`.
1b. **Live classroom reorganisation**: `public/stage.js` (shared 360×720 canvas + teacher cursor mapping), `public/labcontrol.js` (Lab Control Class view / Progress / sidebar), `build/phjoin.js.txt` (sequential join: code → name → avatar). Docs: `docs/LAB_CONTROL.md`, `docs/REALTIME_INTERACTIONS.md`. Acceptance: `tests/e2e-live-classroom.cjs`. Verified on emulated viewports only, not real devices.
1c. **Phase 1 reliability** (`public/reliability.js`, build patch 9 in `build/make-index.cjs`; doc `docs/RELIABILITY.md`; test `tests/e2e-reliability.cjs`). Audit report: `docs/PRODUCT_AUDIT.md`.
1e. **Phase 3 state ownership**: `public/state.js` (merge-on-save, points ledger and post-end adjustments, session owner + host lease), build patch 11 (Results/report display), `tests/e2e-state.cjs`, docs `docs/STATE_ARCHITECTURE.md`, `docs/PRODUCT_DECISIONS.md`. On a real database the merge becomes row versioning (`updated_at` / `version` check) and the lease a server-side session owner.
1d. **Phase 2 configuration integrity (decision-free part)**: `public/integrity.js`, build patch 10, doc `docs/CONFIG_INTEGRITY.md`, test `tests/e2e-config-integrity.cjs`.
2. **Images**: copy `public/img`, `public/avatars`, `public/brand`; `public/images.js` fallback; `.cim` CSS in `public/brand.css`. Acceptance: I1-I5.
3. **Teacher pointer**: event `{k:'p',sid,surf,x,y,vis,click,seq}`; host code `gxScan`/`ptrSend` area in `public/live.js` ("shared teacher pointer"), phone overlay `ptrRecv/ptrDraw`, CSS `.ccptr`. Server must stamp sender role and scope by session. Acceptance: P1-P10.
4. **Progression**: `public/gamify.js` + events from `gxScan` (`docs/GAMIFICATION.md`).
5. **Database / API**: nothing to build yet. Wait for approval of `docs/USER_AUTHENTICATION_AND_IDENTITY.md`; then follow its sections 7-8. No migrations exist for this pass.
6. **Environment**: server env vars only (`CC_AVATAR_PROMPT`, `CC_PUBLIC_URL`, teacher key, hosted mode vars in `docs/DEPLOY_HOSTED.md`). No secrets in the browser.
7. **Not to change**: scoring, ledger (`REW.award`), the five activity engines.

> **Known concurrency risk, and what these tests do not prove.** The merge-by-id saves in this document are read, merge, write on browser storage and are **not atomic**; two tabs can still interleave inside that window. Before several teachers work at once this must become server-side versioned rows or transactions. Also, everything here is *local browser persistence*. Passing the browser tests (including the storage-event sync tests) shows tabs of one browser agree with each other. It does **not** show multi-device synchronisation or genuine server-side persistence, neither of which exists yet.

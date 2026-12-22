# Bolt.new handoff (what to port, exactly)

Source of truth: this repository (`public/`, `server.js`, `build/make-index.cjs`). The built page `public/index.html` is generated; edit sources, not it. Do not rebuild features; port behaviour.

1. **Student screens**: `public/live.js` (`showJoin`, `showIdle`, `openSettings`, name step in `build/make-index.cjs` `phJoin`), copy and flow in `docs/STUDENT_EXPERIENCE.md`. Acceptance: tests J1-J14 in `tests/e2e-student-cursor.cjs`.
2. **Images**: copy `public/img`, `public/avatars`, `public/brand`; `public/images.js` fallback; `.cim` CSS in `public/brand.css`. Acceptance: I1-I5.
3. **Teacher pointer**: event `{k:'p',sid,surf,x,y,vis,click,seq}`; host code `gxScan`/`ptrSend` area in `public/live.js` ("shared teacher pointer"), phone overlay `ptrRecv/ptrDraw`, CSS `.ccptr`. Server must stamp sender role and scope by session. Acceptance: P1-P10.
4. **Progression**: `public/gamify.js` + events from `gxScan` (`docs/GAMIFICATION.md`).
5. **Database / API**: nothing to build yet. Wait for approval of `docs/USER_AUTHENTICATION_AND_IDENTITY.md`; then follow its sections 7-8. No migrations exist for this pass.
6. **Environment**: server env vars only (`CC_AVATAR_PROMPT`, `CC_PUBLIC_URL`, teacher key, hosted mode vars in `docs/DEPLOY_HOSTED.md`). No secrets in the browser.
7. **Not to change**: scoring, ledger (`REW.award`), the five activity engines.

# Known limitations (read before a real class)

1. **The teacher's browser is the authority.** Keep the teacher tab open and online. If it is reloaded or closed, the running session ends (phones are told to rejoin with a new code). Saved results (last 30) stay in that browser.
2. **Not tamper-proof.** Grading and scoring happen in the teacher's browser, not on a server. Students cannot see other learners' screens or the answer key (tested), but this is not the server-authoritative design of the earlier Supabase package. Anyone who knows a class code can try to join; the teacher controls who is admitted via the prototype's lock/remove tools.
3. **No accounts, no cloud storage.** The activity library, results and settings live in the teacher's browser storage. Back up with the library Export button. Opening the app on another computer shows an empty library until you import it. `CC_TEACHER_KEY` only gates opening a class on the relay; it does not hide the teacher page.
4. **Board dragging.** Phones can add/edit board ideas by typing, but dragging, resizing and connecting items by pointer on a phone is not forwarded (pointer events are not relayed). Teacher-side board editing is unchanged.
5. **Supabase transport is verified only against a fake client** (docs/DEPLOY_BOLT.md). A real project has not been tried. The direct relay (`server.js`) is the tested path.
6. **Fonts and the Supabase script load from the internet** (Google Fonts, jsDelivr). Offline/LAN use falls back to system fonts; Supabase mode needs internet. Where Google is blocked, text still works with fallback fonts.
7. **Class size:** default cap 30 (was 12 in the prototype); larger classes were not load-tested. Tests ran with up to 4 phones per activity.
8. **Real devices:** tests used separate headless Chromium browsers with phone-sized screens, not physical phones, Safari/iOS, or flaky mobile networks.
9. **Large activities:** pictures embedded in activities make every screen update big; over Supabase broadcast limits this may fail.
10. Not built: server-side persistence, multi-teacher accounts, Describe & Guess / Discuss & Decide engines (planned in the prototype, no rules were invented), the AI Lesson Planner screen (code exists in the earlier package, not wired here).

11. **Phase 1 repairs only.** Storage-failure notices, corrupt-data backup, running-class confirmation and launch-time validation exist (`docs/RELIABILITY.md`). Other audit findings (multi-tab overwrite, deck deletion, ranking setting conflicts, groups of three, and more) are open; see `docs/PRODUCT_AUDIT.md`.
12. **Phase 3 state safety (browser-only).** Two tabs of one browser no longer overwrite each other's library, decks, boards or results (merge by id, conflicts keep both versions), teacher adjustments after the end reach Results/report/CSV, and previews/simulations ask before replacing a running class. Still true: one `S` per tab; read-merge-write is not atomic across tabs; the host lease is advisory; nothing here protects two *browsers/computers* (they have separate storage) and there is still no server database. See `docs/STATE_ARCHITECTURE.md`.

## Hosted mode (CC_HOSTED=1) changes
Items about the teacher tab being the authority, reload losing the session, and tampering by students do not apply in hosted mode (the prototype runs on the server; tested in e2e-hosted.cjs). New limits are listed in DEPLOY_HOSTED.md (needs Chromium on the server; streamed screen; shared-key teacher login; live classes end if the server restarts; not tested on real phones or a real deployment).

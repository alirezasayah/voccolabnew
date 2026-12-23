# Reliability layer (Phase 1 of the product audit)

Implements findings A1, A2, A3, E1 and B1/E2 of `docs/PRODUCT_AUDIT.md`. Nothing else from the audit was changed in this phase.

| Finding | Before | Now | Where |
|---|---|---|---|
| A3 storage failures | `saveLib/saveRes` swallowed errors; the editor showed Ready and results were lost without a word | Every failed write to a `cc2_*` key raises a red bar that stays on screen: "Your changes were not saved" with **Download library backup**, or "Class results were not saved" with **Download results** (CSV + JSON). The editor keeps the work marked unsaved. The bar clears by itself when a later save works. A blocked-storage check runs at start. | `public/reliability.js` (wraps `localStorage.setItem`, replaces `commit`) |
| A2 unreadable saved data | Library silently replaced by samples and overwritten | The exact unreadable text is copied to `cc2_corrupt_<name>_<time>` first, an amber notice explains it with **Download the unreadable data**, then the app starts with samples. Wrong-shaped JSON counts as unreadable. An empty list `[]` is not an error (reseeded quietly, as before). The unreadable value is reset in place after the backup, so the notice does not repeat on each reload. | `build/make-index.cjs` patch 9 (`ccJson`), notice in `public/reliability.js` |
| A1 session overlap | Launching or planning another class replaced the running one | If a class is live, or has learners in its lobby, a dialog names it (title, code, learner count): **Keep the current class** or **End it, save results and continue** (results are saved to Results first). An empty lobby is replaced without a prompt. Covers Launch, the launch screen's Start, new Lab Control plan, plan start. | `public/reliability.js` (`guard`) |
| E1 empty-title save | "Save draft & leave" discarded the activity | The editor stays open with your work, shows what is missing; once a title exists the same button saves and leaves. | `ACT.leaveSave`, `commit` |
| B1/E2 launch-time validation | A Ready activity was never re-checked; a deleted deck gave a false "Activity complete" | Launch, Start, add-to-plan and plan start re-run `actIssues`. A broken activity cannot start: a dialog lists the problems with **Open in editor**. Drafts cannot be launched by any route. | `ACT.launchAct`, `createSession`, `plAdd`, `plCreate` |

## What this does not do
- Deleting a card deck that activities still use is still allowed (the activity is then blocked at launch, with a reason). Blocking the deletion is a Phase 2 item.
- Two teacher tabs can still overwrite each other's library (audit F3, Phase 3).
- Teacher points added after a class ends still do not update the saved Results row (audit F5, Phase 3).
- The relay still holds the old class code open until it goes idle after "End it and continue".
- Storage-failure handling covers browser `localStorage` only. There is no server database in the tested path, so there is no server-side save to report on.

## Verified how
`tests/e2e-reliability.cjs` (real Chromium against the local server; storage failures injected by replacing `setItem` before the page loads so the app's own wrapper sits on top). Emulated desktop browser only: no physical devices, no hosted/Supabase mode, no real network. The suite is part of `tests/run-all.sh`.

Test fixture note: `tests/e2e-matchbuild.cjs` built Match & Build activities marked Ready without the required student instructions, which the editor itself would refuse. The launch check now refuses them too, so the fixture gained `instr`.

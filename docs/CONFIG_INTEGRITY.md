# Configuration integrity (Phase 2 of the product audit, decision-free part)

Implements the audit items that need no product decision. Scoring and engine rules are unchanged; these are display, validation and wording fixes.

| Audit | Before | Now | Where |
|---|---|---|---|
| Q1 First 3 vs question points | Editor, learner phone and teacher view showed "50 coins" per question although First 3 scores from the reward table | In First 3 mode the editor replaces the points input with "Not used in First 3 mode…", learners and teachers see "First 3 score: 30 / 20 / 10 coins". Other modes are unchanged. | build patch 10, `public/labcontrol.js` |
| Q9 timer lost on mode change | Quiz timer 45 → Free → Speed became 20 | The last non-zero timer is remembered (`set.lastTimer`) and restored; a never-set timer still defaults to 20 | `public/integrity.js` (`ACT.setMode`) |
| Q10 unvalidated numbers | Negative, blank, fractional, text or 1e9 rewards and bonus were accepted | Ready is blocked with a message: reward 1–3 whole numbers 0–1000 (First 3 only), speed bonus whole 0–1000 (empty allowed), timer ≤ 3600 s | `public/integrity.js` (`actIssues`) |
| B7 capacity "n / 12" | Fixed 12 | Shows `CC_CONFIG.maxLearners` (default 30), the limit actually enforced | build patch 10 |
| B3 class mode text | Launch rule text described the stored mode (e.g. Speed) while class mode always runs Timed | The rule text describes Timed in class mode | `public/integrity.js` (`ptsRules`) |
| B5 deck vs typed questions | An Interview using a card deck still demanded a Partner A question | With a valid deck chosen the typed-question requirement is dropped; without a deck it stays; a missing deck is still reported | `public/integrity.js` |
| B6 wording | Speed-mode loser was told "No answer was submitted"; Find someone who told learners to "wait for more people" when they had used every classmate | "Question closed. A classmate answered correctly first." and "…Tap Skip this mission below." Other cases keep the old text | build patch 10 |

## Not done: needs your decision (still open)
- C1/B2 "Show ranking to learners" is bypassed by live competition progress.
- B4 groups of three get two learners with the same role.
- C4 three "Sound" controls with different scope.
- C5 role-play timer is advisory only.
- Q5 participation points are awarded to wrong answers.
- Discuss & Decide and Describe & Guess specifications.

## Verified how
`tests/e2e-config-integrity.cjs` (emulated Chromium, localhost). Not tested on physical devices, hosted mode or real networks.

# VOCCO Lab progression: levels, badges, Trophy Room, victory screens

Status: implemented and covered by `tests/e2e-gamify.cjs` (62 checks, emulated phones only). No real-device testing yet.

## 1. Model
The host (teacher page) **observes** the existing engine and sends each phone a cumulative list of verified events inside its normal frame (`gx`). The phone (`public/gamify.js`) turns them into progression. Scoring and `REW.award` are untouched.
Event sources (all in `public/live.js`, `gxScan`):
- `coin`: each coin-ledger entry (`S.led`) for that learner, id `c:<runId>:<ledger key>`; the ledger already refuses duplicate keys.
- `ans`: a graded quiz answer (`S.subs[q].ok` is a real boolean, quizzes only), id `a:<runId>:<question>`.
- `done`: the engine's own `completedNow(pid)`; for quizzes the learner must also have answered at least one question. Carries correct/wrong/total and whether the learner was in a team.
- `teamwin`: reserved. **No activity emits it** (see limits).
Previews and simulations (`S.preview`, `S.sim`) emit nothing.

## 2. Lifetime coins vs balance
- Lifetime coins earned = sum of **positive** ledger entries. Drives level. Never decreases.
- Balance = sum of all ledger entries (positive and negative, e.g. a teacher removing points). Can go down.
The app has no spending feature; removals are the only negative entries.
Not observed: point adjustments made by the teacher after a Control Center session is done (`PL.pts`), which bypass the ledger.

## 3. Levels (initial thresholds, lifetime coins)
1 Rookie 0 · 2 Explorer 100 · 3 Challenger 250 · 4 Contender 500 · 5 Specialist 900 · 6 Veteran 1,500 · 7 Expert 2,400 · 8 Master 3,600 · 9 Champion 5,200 · 10 Legend 7,200. Level 10 shows "progression complete". Level-ups show a small toast and a chip pulse (never a modal).

## 4-5. Badges and exact conditions
| Badge | Condition |
|---|---|
| First Challenge / Regular Player / Dedicated Player | 1 / 10 / 50 `done` events |
| First Success / Sharp Mind / Precision | 1 / 10 / 50 graded-correct answers |
| On a Roll / Unstoppable | 3 / 5 graded-correct answers in a row (any graded wrong answer resets; counted across activities; ungraded activities neither add nor reset) |
| Perfect Round | quiz `done` with total>0, every question answered, right = total, wrong = 0 |
| Team Player | `done` in an activity where the engine placed the learner in a pair/group |
| Team Champion | a `teamwin` event only |
Badges are awarded the moment the event arrives, once, with a small toast.

## 6. Persistence
`localStorage` key `cc_gam:<name lower-case>` on the phone (lifetime, balance, level, counters, badges, seen event ids up to 3000). Survives reloads and later sessions on the same phone/browser **for the same name**. There are no accounts or database tables, so no migration was added and nothing is stored server-side.

## 7. Duplicate protection
Every event has a run-scoped id; seen ids are stored. Re-sent frames, reloads and reconnects replay the same ids and change nothing (tested: synthetic replay and a real phone reload).

## 8. Trophy Room
Opened from the player card (tap the avatar chip, then Trophy Room). Shows avatar, name, level, lifetime coins, balance, progress bar, badges earned / 11, earned badges (gold border, star) and locked badges (dashed, dimmed, lock, requirement text). Mobile-first single column.

## 9. Victory / completion
Shown as a short dismissible strip at the bottom, once per result.
- **Victory** only for quizzes, only when the session is finished, the learner is rank 1 in the engine's existing `ranks()` and has more than 0 coins. Ties are labelled "Shared 1st place".
- Everything else (not first, not a quiz, nobody scored, learner finished early): "Activity complete", with rank/coins only where the engine has them.
- Teams: shows the squad's combined coins; no team winner is declared.

## 10. Known limitations
- Progress is per phone and name; a borrowed phone or cleared storage loses/mixes progress. Anyone can type another name; treat it as classroom fun, not a credential.
- Only quizzes provide graded correctness, so accuracy/streak/Perfect Round badges come only from quizzes. Other activities give coins, completion and team participation.
- No engine activity defines a winning team, so Team Champion cannot currently be earned. No victory is shown for non-quiz activities.
- Perfect Round and `done` were verified with synthetic events; the real-engine run covered coins, answers, replay, end-of-session ranking and the card/Trophy Room, not a full completed quiz.
- Level thresholds are initial defaults and can be tuned in `public/gamify.js`.
- Emulated phones only; not tested on iOS Safari/Android devices or Iranian networks.

# Role-play timer: Advisory and Enforced (product decision 3)

The role-play timer (minutes, set on the activity) starts **per learner** when they tap Start Role-play. What happens at 0:00 is now a setting, shown in the editor once a timer is set:

| Mode | At 0:00 | Default |
|---|---|---|
| **Advisory** | the phone says "Time is up. Finish when you are ready." and the learner carries on | yes; also what every activity saved before this feature does (no value stored) |
| **Enforced** | that learner's role-play ends automatically and moves to the normal next step (self rating, partner rating, reflection, or done). The phone says in advance "The role-play ends when this reaches 0:00." | no |

## Teacher controls during the class (card at the top of the live view, Arena and Control Center)
- **Advisory / Enforced** switch. Switching to Enforced never ends a conversation already past its time: those learners get a visible 60 seconds first.
- **+1 / +2 / +5 min**: extends everyone in the scene (an overdue learner gets the full extension from now) and every learner who starts later.
- **Turn timer off / Restart timer**: clears all deadlines (nothing ends, even in Enforced) / restores the configured minutes.
- **Finish the scene for everyone**: moves every learner on, in either mode.
- Status line: how many are in the scene and how many are past time. Events are logged (`S.rpLog`).

A paused session never auto-ends anyone (the existing pause already shifts deadlines). A timer of 0 means no timer, no card, nothing enforced.

Validation: timer 0–60 whole minutes; mode must be Advisory or Enforced.

## Limits
- Enforcement runs on the teacher's browser (as all engine logic does), so it stops if that tab is closed or frozen.
- Per-learner or per-group extension is not offered; extensions are class-wide.
- The 60 s grace and the extension steps are my choices.
- Other timers (quiz question timer, Match & Build time limit, turn timer) were not changed.

Files: `public/rptimer.js`, build patch 15. Tests: `tests/e2e-rptimer.cjs` (23 checks, emulated Chromium).

# Participation settings (product decision 4)

Scope: **Answer & Check**. Other activity types keep their existing flat participation reward (per turn spoken); the safeguard below does not apply to them.

## Three separate rewards
| Reward | Ledger type | Set where | Given when |
|---|---|---|---|
| Correctness | `answer` | question points (or the First-3 table) | the answer is correct |
| Bonus | `bonus` | speed bonus (Speed mode) | the fastest correct answer |
| Participation | `participation` | Points → "Participation points per answer" | per the rule below, **even if the answer is wrong** |

Before this change the speed bonus was added into the `answer` entry. It is now its own entry; the learner's total and the per-question coins are unchanged. A wrong answer earns no correctness coins and never removes coins (negative amounts are blocked by the editor rules and no code path subtracts on a wrong answer; test F2.6).

Results: every stored Results row has `pts.by = {answer, participation, bonus, …}`; the report shows "(answers 10 · participation 2 · bonus 5)"; the CSV has *Correctness / Participation / Bonus / Other earned* columns; teacher adjustments stay a separate column (Phase 3). The learner's feedback card shows "+N participation" next to the question coins.

## Participation rule (teacher setting)
| Setting | Meaning | Default |
|---|---|---|
| Rule = *for every answer submitted* (`every`) | any submitted answer earns it | **activities saved before this feature keep this** (no field stored) |
| Rule = *only for a real attempt* (`meaningful`) | needs all of the below | **new activities start with this** |
| A real attempt takes at least *N* seconds | from the question opening (Free mode: from the learner's previous answer, or the start) | 3 |
| Stop after *N* wrong answers in a row (0 = never) | the next wrong answer earns nothing until a correct one resets the run | 4 |
| typed answers | at least 2 characters | fixed |

Withheld awards record a reason (`too fast`, `answer too short`, `too many wrong in a row`) on the submission and a count on the teacher's Results row (`partWithheld`). Learners are not told why (to avoid teaching how to game it).

Validation: seconds 0–60 whole, streak 0–50 whole, participation ≤ 1000, rule name known; otherwise the activity cannot be Ready (existing launch-time check).

Simulations bypass the rule (their learners answer instantly by design). The rule is evaluated on the teacher's browser, as all scoring is.

## Choices I made that you may want to change
- The defaults (3 s, streak 4) and the "2 characters" rule are my choice; they are settings except the character rule.
- Random clicking is detected only by speed and wrong-answer runs. A learner who waits 3 s and clicks option A every time on a 3-option quiz would still earn participation until the streak limit stops them. Pattern detection (same position repeated) was not added; say if you want it.
- Activities from the AI planner or an import keep the legacy `every` rule until the teacher changes it.

Files: `public/participation.js`, build patch 13, `public/state.js` (stamp + CSV). Tests: `tests/e2e-participation.cjs` (23 checks, emulated Chromium).

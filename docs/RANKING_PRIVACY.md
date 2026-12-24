# Ranking privacy (product decision 1)

Setting: Answer & Check, "Show ranking to learners" (`set.lb`).

| | OFF | ON |
|---|---|---|
| Learner phone, during the quiz | own score and progress only. The live competition panel (Top 3 / Live progress First 3 / Speed) is hidden entirely because it names classmates and shows their scores or places | competition panel as before (still needs "Show live competition progress") |
| Per-question feedback | no "Rank" | "Rank #n" |
| End of activity | "Your score", "Correct answers" | plus "Your rank" and a public leaderboard (names, scores) |
| Result strip / victory banner (`live.js` + `gamify.js`) | "You earned N coins." No placing, no "Victory", no tie text | "Victory! 1st place" / "You finished 2nd of 5" |
| Teacher live table, report, stored Results, CSV | full ranking and every score | same |

Editor: the checkbox now explains both states, and the competition checkbox says "(hidden while ranking is off)".

Files: `public/ranking.js`, `public/live.js` (event payload), `public/gamify.js` (wording guard), build patch 12 (editor text). Tests: `tests/e2e-ranking.cjs` (21 checks, emulated Chromium).

## Not changed, and why (needs your decision if you want it changed)
- **Match & Build** shows a solo learner "Rank #n" at the end and a team learner their team's points. These activities have no "Show ranking" setting, so the decision's ON/OFF switch does not exist there. I did not invent one.
- **Class-mode spotlight** ("Name is answering") names the classmate the teacher picked. It is a participation device, not a ranking.
- "A classmate answered correctly first" (Speed mode) names nobody.
- Phones are the app's simulated frames and the relay event path; no physical phone was used.

# Product decisions (teacher, 24 Dec 2026)

These five decisions are the specification for the items they cover. Status is stated per decision; "implemented" means automated emulated-Chromium tests pass, not that it was tried on real phones.

| # | Decision (summary) | Status |
|---|---|---|
| 1 | **Ranking and privacy.** Show ranking OFF: learners never see other learners' names, scores, positions or comparisons; they still see their own score and progress. ON: public leaderboard with names and scores. The teacher always sees the full ranking and every result. | **Implemented** (`docs/RANKING_PRIVACY.md`, `tests/e2e-ranking.cjs`). Open question: Match & Build has no ranking setting and still shows a solo learner "Rank #n". |
| 2 | **Groups of three.** Role-play with three roles assigns all three. Information Gap prefers three distinct information sets; if only A and B exist the third learner may not be empty. Nobody is silently excluded or left waiting. | Specified. Implemented (see GROUPS_OF_THREE.md) (audit B4: three learners get roles A, B, A). |
| 3 | **Role-play timer.** Default advisory (signals elapsed time, learners continue). Teacher can switch to enforced (auto end/advance), extend time and override live. Never interrupt a meaningful conversation by surprise. | Specified. Implemented (see ROLEPLAY_TIMER.md). |
| 4 | **Participation points.** Correctness and participation are separate. Wrong answers can earn participation coins; correct answers earn the correctness reward; coins already earned are never removed by a wrong answer. Teacher controls participation settings; random clicking and repeated guessing are not rewarded; correctness, participation and bonus stay separately identifiable in results. | **Partly.** Separately identifiable in results: done in Phase 3.2 (`pts.by` per type: answer / participation / bonus / teacher). Not yet: teacher settings and the random-click safeguard. |
| 5 | **Sound controls.** Categories: correct, incorrect, coin/reward, timer warnings, new round/activity, achievement/unlock, winner announcement, general notifications. Master volume, mute all, per-category mute and volume. Teacher-computer settings never silently change learner devices; a separate classroom-wide setting applies to learner devices. Incorrect-answer sound soft and non-punitive. | Specified. Implemented (see SOUND_CONTROLS.md). |

Phase 3 (state ownership, results consistency, multi-tab safety) is documented in `docs/STATE_ARCHITECTURE.md`.

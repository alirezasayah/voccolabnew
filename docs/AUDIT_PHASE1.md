# Class Contest — Phase 1: implementation audit and gap analysis
Date: 2026-12-20. Nothing was changed or removed to produce this audit. Status words: **Working** = exercised by an executed test or run; **Partial** = exists but incomplete; **Code only** = written, not wired into a UI; **Missing**; **Undefined** = the owner has not specified it.

## 1. What exists today (three code bases)
| Code base | Where | What it is | Condition |
|---|---|---|---|
| A. Approved prototype | `app/src-prototype/class-contest.html` (2,513 lines, vanilla JS, global state `S`, 26 `ACT` handlers, ~209 distinct `data-a` actions, localStorage) | The complete teacher + learner UI for 2 families (Answer & Check; Exchange & Interview incl. Collaborative Board) + Match & Build (5 formats), Control Center, results, simulated phones | UI/behaviour approved by the owner. No accounts, no database. State lives in one browser page. |
| B. Live layer + hosted mode | `app/` (`server.js`, `public/live.js`, `hosted.js`, `public/teacher.html`) | Real phones join the prototype; hosted mode runs the prototype in headless Chromium on the server and streams it to the teacher | 20 + 144 executed e2e checks pass. Not a native app (see §3). |
| C. Supabase backend + minimal React app | `pkg/` (`supabase/migrations/0001–0007`, `src/engine`, `src/planner`, `src/features/*` 409 lines of TSX, plus Bolt's own 0008 fix) | Real schema (17 tables, ~50 RPCs, RLS), server-side grading, quiz editor/live/play, board RPCs, groups, lessons tables, rule-based planner | Backend: 90 DB checks + planner/engine tests passed locally; Bolt reported an API end-to-end quiz flow passing. UI is a scaffold (quiz only), not the prototype design. |

## 2. Feature-by-feature audit
Legend for the last column: dep = dependency. "Test" = what must exist before it may be called complete (teacher + student, real browsers).

### 2.1 Accounts, classes, data
| Feature | Existing | Condition | Required change | Dep | Test needed |
|---|---|---|---|---|---|
| Teacher authentication | B: shared-key list (env). C: Supabase auth (email) + RLS | B Partial (no reset, no accounts). C Working at API level, UI minimal | Real accounts (C), sign-up/sign-in/reset UI | DB, hosting choice | login, wrong password, session expiry, isolation |
| Teacher data isolation | C: RLS + `cc_assert_teacher`; B: per-teacher Chromium profile | C Working (DB tests). B Working (e2e H14) | Keep C as the model | — | two teachers cannot read each other's activities/sessions/results |
| Classes & student rosters | C: `classes`, `class_members` tables only. A: none | Code only (tables, no RPC/UI) | Roster CRUD, CSV import, assign class to session (spec step "Select class → Add students") | auth | create class, add/remove students, session uses roster |
| Student identity | A/B: display name only, anonymous. C: anonymous auth + `join_session` | Working (name + code) | Optional roster match; reconnect keeps participant (B does) | roster | rejoin same participant after reload/drop |

### 2.2 Activity library & editors (activity creation separate from session)
| Feature | Existing | Condition | Required change | Dep | Test |
|---|---|---|---|---|---|
| Activity library (save/duplicate/delete/mark ready, 8 examples) | A (localStorage) ; C: `activities`, `activity_versions`, `save_activity`, `cc_validate_activity` | A Working. C: schema Working, UI only quiz | Native library on C's tables; import of A's JSON (`importPrototype.ts` exists, 26 lines) | editors | save → reuse in 2 sessions → original unchanged |
| Answer & Check editor (quiz types, modes speed/first3/timed/free, short-answer validation, media) | A full; C: quiz editor (MC/TF only) | A Working. C Partial | Port all question types, validation rules and mode settings from manuals 645d…/b0eb…/8557… | shared form components | create quiz with every type, grade each |
| Exchange & Interview editors (interview, questionnaire, info-gap, role-play, find-someone-who, whole-class mode, collaborative board) | A full | A Working. C: board RPCs only | Native editors per manual; keep "no leakage of private role/answer data" | — | private-data tests (exist for B: e2e-formats) |
| Match & Build editors (pairs, domino, sentence build, sort-it, memory) | A full | A Working (B smoke-tested only) | Native editors + student play | — | full game to completion (NOT yet tested anywhere) |
| **Discuss & Decide** (6 formats) | none | **Undefined**: the spec files named in the briefs ("…Discuss and Decide – Activity Configuration Settings and Logic.md" etc.) were never supplied to me; briefs conflict on whether it is a top-level family or formats inside Exchange & Interview | **Owner decision U-08** | decision | — |
| **Describe & Guess** | none | **Undefined**: no rules (turns, secret targets, scoring) in any supplied file | **Owner decision U-08** | decision | — |

### 2.3 Sessions and live classroom
| Feature | Existing | Condition | Required change | Dep | Test |
|---|---|---|---|---|---|
| Session creation (select class → students → activities → order → settings → start) | A: launch single activity or Control Center sequence (PL). C: `create_session` | Partial: no class/student step, single-activity sessions only in C | Multi-activity server sessions ("Phase 1b" in earlier docs), wizard | rosters, schema extension | full wizard e2e |
| Start/pause/resume, timers, lock, reveal, transitions | A Working (Control Center). C: `start_session`, `lock_session`, `go_to_question`, `reveal_question`, `cc_tick` | A Working. C Partial (quiz only) | Per-activity control rooms (spec: no irrelevant controls) | engines | timer expiry, lock rejects late submit |
| Monitor students/submissions, spotlight, raise hand | A Working; C: `heartbeat`, `set_spotlight`, `raise_hand`, realtime | same | Native control room | realtime | teacher screen updates when student submits |
| Scores / leaderboard / results / history | A: results page (localStorage). C: `score_events`, `get_leaderboard` | A Working but browser-local. C Partial | Persistent results + session history per teacher | DB | results survive reload; isolated per teacher |
| Student reconnection | B Working (reload rejoins same participant); C: `get_my_state` | Working | Same in native app | — | drop network/reload mid-activity |

### 2.4 Student application
Mobile-first student UI exists only as the prototype's phone renderer (A) delivered by mirroring (B). C has Join/Play pages for quiz only. **Required:** native student app with all formats.

### 2.5 AI Lesson Planner
Code only: registry generated from code, interpreter, matcher, generator, audit, simulator, pipeline, provider interface (`src/planner`, tests 24/24); `lessons`/`lesson_runs` + RPCs (23/23). **Rule-based, not AI. No planner screen. No LLM provider/edge function. Not launchable live (needs multi-activity sessions).** Undefined parts are listed in `docs/ai-lesson-planner/` (open decisions).

### 2.6 Infrastructure
| Item | State |
|---|---|
| Realtime | B: SSE relay (tested). C: Supabase Realtime (Bolt reported working; our adapter only tested against a fake client) |
| Migrations | 0001–0007 + Bolt 0008 (join-code `gen_random_bytes` schema fix) — **0008 must be merged back into the source of truth** |
| Backup/recovery, logging, deploy docs | Partial docs (DEPLOY_NODE/HOSTED/BOLT). No backup procedure, structured logging or production build pipeline for a native app. |
| Real deployed-server verification | **None.** |

## 3. Architectural limits that block a production application
1. **Prototype = DOM strings + global state, one browser page.** It cannot be a multi-teacher native app as-is; the activity *logic* is entangled with rendering and with simulated devices (`DEV`).
2. **Hosted mode streams a Chromium window.** The directive says this must not be the permanent architecture; it stays as a dev/testing tool and a stopgap.
3. **Two competing backends.** B (relay + teacher-authoritative prototype) and C (Supabase, server-authoritative) overlap. C is the only one that fits the directive.
4. **C covers one family (quiz) end to end.** Every other format has no server engine and no native UI.
5. **Single-activity sessions in C**, while the product needs ordered multi-activity sessions.

## 4. Smallest appropriate migration (proposal for Phase 2, for your approval)
- **Keep:** the prototype as the visual/behavioural specification and regression oracle; its CSS/design tokens; activity data model and example library; the TS engine; Supabase schema + RLS + RPCs (C); planner; all test suites; B as dev/test tooling.
- **Change:** build the native React app (teacher desktop-first, student mobile-first) on C. Port one format at a time: server rules in SQL/TS + editor + student view + live controls, each verified against the prototype's behaviour. Extend C with rosters and multi-activity sessions.
- **Order (value first):** shared shell + auth + library → Answer & Check complete → session wizard + control room → Exchange & Interview formats → Match & Build → planner UI → reports → deployment verification. Demo environment (seeded, resettable) ships from the first milestone and grows.
- **Not done by this audit:** no code changed, no test re-run beyond what is already reported.

## 5. Decisions I need from you before Phase 2 can finish
1. **U-08:** Are Discuss & Decide and Describe & Guess top-level systems (as in this directive) or formats inside Exchange & Interview (as in earlier briefs)? Please supply the specification files for both (the briefs refer to "Discuss and Decide – Activity Configuration Settings and Logic.md" and a mobile-experience file; I have never received them). Without them I will not invent rules; I will build the other three systems first.
2. **Hosting:** Is Supabase (Bolt Database) the intended production backend? (It matches the work already done.)
3. **AI provider** for the planner (needs a server-side key from you), or keep rule-based until then.
4. Confirm that Bolt is only used for hosting/build, and that I should build inside this repository (not a new one).

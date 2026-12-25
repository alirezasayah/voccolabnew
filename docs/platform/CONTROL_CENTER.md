# LIVE CLASS CONTROL CENTER — status

Brief: "Master Implementation Prompt: Live Class Control Center" (Dec 17). Implemented **in the prototype only** (`reference/prototype/class-contest.html`, tab "Control Center"). Not implemented in the Supabase backend or React app.

## Audit result (before changes)
Reusable unchanged: Activity Library/authoring, all execution engines (quiz, interview, questionnaire, info-gap, role-play, fast sentence writing, whole-class, Match & Build, board), instruction slides, modeling, timers/pause, scoring ledger, groups, reports.
Missing/wrong: one activity per session (`S.act`); no sequence; participants not persistent across activities; simulated phones always shown beside the live screen; no avatar action panel; no praise/feedback; no event feed; no summary; instruction pointer only worked in the modeling stage.

## Design
`PL` (session wrapper) holds: ordered `items` (session-specific copies of library activities: original library entry is never modified), one persistent participant list, cumulative points, event log, teacher messages, attention marks. Each item runs through the existing engine via `mkSession` with the same join code and participants, so no engine was changed. Statuses: pending / active / done / skipped.

## What works (tested by `reference/prototype/t24.js`, 49 checks, all pass in the in-page simulation)
Plan sequence (add, drag-reorder, ▲▼, duplicate, remove, estimated duration), create session + unique 6-digit code, lobby (avatars, close/reopen joining, remove learner, demo students), start, instruction presentation with teacher-controlled slides and a **pointer mapped to normalized coordinates shown on learner screens**, Class view avatar grid with real statuses, Activity monitor (existing per-engine controls), Submissions (quiz answers per learner/question; other formats show status/progress), event feed with learner/type filters, learner panel (praise, corrective, private message, points award/remove never below zero, attention mark, remove learner), class announcements, timer ±1 min, pause/resume, add/remove/skip/jump/rerun activities during class with confirmation when the running activity is affected (submissions kept in Results), next activity, end session, summary. Developer simulator (phones) hidden unless toggled and labelled.

## Not done / limits
- It is an in-page simulation. "Real learners" requires the backend: no multi-device realtime, pointer broadcast, or event streaming was built or tested.
- Describe & Guess has no engine and Discuss & Decide is "coming soon": the Control Center lists no controls for them. Their behaviour was not specified in the brief, so none was invented.
- Live pair/group reassignment mid-activity, "reset learner attempt", per-question navigation inside the side panel, randomisation shortcuts and "speaking" status are not in the Control Center (existing engine controls remain available in the Activity monitor tab). No speaking status is shown (Google Meet audio is not observable).
- Events are derived from state changes: joins, quiz submissions, completions, teacher actions. Other engines do not emit per-answer events.
- Disconnected/reconnected states cannot occur in the simulation.
- Backend gap: `sessions` holds one activity snapshot; a multi-activity session needs `session_activities` (position, status, instance config, per-instance keys) plus feedback/pointer channels. See ROADMAP Phase 1b.
- Mobile layout collapses to one column; the sidebar drawer behaviour was not built.

## Redesign (Dec 18 brief + dashboard reference)
Done in the prototype, on top of the same `PL` wrapper (no second engine, no duplicated state):
- Dark three-column desktop layout: left = session (title, join code, learners n/12, share, close joining) + full activity playlist (drag reorder, ▲▼, duplicate, delete, add, library); centre = activity header + four tabs (Class view, Answers, Progress, Activity settings); right = Teacher Command Panel (Timer, Activity controls, Class actions, Quick feedback, Next activity).
- Phone mockup removed from the production views (instruction presentation, class view, answers, progress, settings). Instruction slides now fill a large presentation canvas with slide counter, previous/next, repeat, start, skip, learner indicators and the shared pointer. The developer simulator is still available through "Show developer simulator" (nothing deleted).
- Class view adapts to the activity: Answer & Check shows the current question, per-option distribution, correct answer; Exchange & Interview with pairs shows pairs and progress; other formats show learner status/progress. Live activity feed and activity progress sit below.
- Learner avatar click opens a compact popover (praise and corrective via dropdowns, private message, points, attention, remove). Quick feedback chips go to the selected learner or the whole class.
- Controls are shown only when the engine supports them: Next/Lock/Reopen/Show answer (quiz), Skip, Results, More (engine-specific controls under Activity settings), Random learner (no repeats), timer pause/resume/±1 min/reset (reset only for quiz question timers).
### Not in the redesign (honest list)
- Previous question, Reset activity and live Shuffle are **not shown**: the engines cannot do them safely. Pairs/groups management stays inside Activity settings.
- The modeling stage still uses the existing phone-shaped demo (it demonstrates the learner screen); only instruction presentation was changed.
- Discuss & Decide and Describe & Guess have no engine, so no data or controls are shown for them.
- Verified only with a 1600 px screenshot and the in-page tests; not tested at other resolutions, on touch devices or with real learners.

## Fixes of Dec 18 (board, learner actions, learner preview)
1. **Teacher live board.** For board activities the Control Center opens a "Board" tab (default) that renders the existing teacher board over the same `S.bd` data learners use (no copy, no static preview): the teacher adds, edits, moves and removes items under the board's permission model, authors are shown, and the state survives tab switches. Tested: teacher idea visible in the learner view, learner idea visible to the teacher, teacher edit/remove reflected for learners (`t25.js`, 17 checks).
2. **One learner interaction path.** The floating learner popup is removed. Clicking an avatar switches the right sidebar to that learner's panel (positive and corrective buttons, custom feedback, back to class panel). Each avatar has five small icon buttons (award, remove, private message, attention, view screen) that do not change the selection. + / − open a compact inline control on the avatar; messages and the screen preview open in the sidebar. The class panel no longer contains a second quick-feedback block (class-wide "Announce" remains). Feedback never changes points; point changes are recorded as separate events.
3. **Per-learner screen preview.** The big simulator is no longer part of the Control Center; "Open developer testing tools" remains as a small separate link. The phone icon shows that learner's screen in the sidebar, rendered by the same `learnerHTML` function the learner device uses, read-only.
### Limits of the preview (important)
- Participants in this prototype are simulated, so "actual learner state" means the shared session state plus, for learners that have a simulated phone, that phone's draft. Text a real learner has typed but not submitted cannot be seen, because no device-to-teacher state channel exists. A production version needs a teacher-authorised RPC returning that learner's own state (and a broadcast of device-local view state), reusing the same React components.
- "Real time" here means the page re-renders from the shared in-memory state. No network synchronisation was built or tested.
- Private role content (info gap / role-play) is rendered by the same engine function, so it is per learner; this was not specifically tested for those formats in this round.

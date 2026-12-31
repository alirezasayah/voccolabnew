# Prototype vs real app: parity audit (2026-12-30)

Reference screens captured from the prototype itself (`src-prototype/class-contest.html`, run headless) are in `docs/golden/`: `library.png`, `editor-<format>.png`, `live-<format>-*.png`. Every row below is compared against those.

Status: **DONE** same behaviour and look in the real app · **PARTIAL** exists, differs · **MISSING** not in the real app · **SERVER** server already supports it, no screen yet.

## Activity settings (prototype `a.set`, `a.pm`, `a.cap`, `a.pre`)
| Prototype setting | Status | Notes |
|---|---|---|
| Title, student instructions, CEFR level | DONE | quiz editor |
| Competition mode (Speed, First 3, Timed, Free), timer, feedback, bonus, rewards, show ranking | DONE | |
| Show live competition progress, timer warning sounds | MISSING | `set.comp`, `set.sound` not in editor or phone |
| Who is it for: Solo / Pair / Group / Class activity | PARTIAL | quiz editor offers Individual and Whole class (everyone, random learner, teacher chooses; points on/off), with a teacher "Answering now" card and student turn banners. Pairs and Groups are greyed out for quizzes (not built) |
| Class activity: who answers (all / one picked), scoring on/off, share class answers | SERVER | `pm.class` is enforced by `submit_answer`; no editor, no phone screen |
| Pair/group assignment (auto, random, by size/count) | PARTIAL | teacher can set groups in the live screen; no editor defaults |
| Extra instructions per mode ("shown as a card") | MISSING | |
| Before the activity: instruction cards (teacher- or learner-paced), short explanation, work type, duration, image | DONE (untested on devices; image + modeling examples not yet) | the whole `pre` phase, and the teacher "Instructions / Activity" stage with a presentation pointer |
| Modeling (example questions before starting) | MISSING | |
| Preview instructions / Try as student | MISSING | |
| Questions: accordion, move up/down, duplicate, delete, five types | PARTIAL | five types done; accordion and Duplicate missing |
| Order and randomness: shuffle questions, shuffle options per learner | PARTIAL | option shuffle per learner DONE; shuffling question order not built (the server fixes question order) |
| Confidence rating after answering (never scored) | MISSING | `cap.eval.self` kind confidence |
| Points: participation, accepted, completion, team, collect | PARTIAL | participation coins editor DONE; accepted, completion, team, collect not built |
| When does it end: target score, total correct answers, time limit, any/all | MISSING | only "End session" by the teacher |
| Card decks (reusable instruction cards) | MISSING | `cap.deck`, deck library |
| Turn-taking, voting, peer review, self and teacher evaluation for turn activities | PARTIAL | role-play evaluation done (0018); turn-taking and voting for interviews missing |
| Export library, "How the settings fit together" audit page | MISSING | |

## Teacher screens
| Prototype | Status |
|---|---|
| Top bar and tabs (Activity Library, Control Center, Live session, Results) | DONE (branded names) |
| Library with family cards, format picker, rows with Try / Simulate / Launch / Edit / Duplicate / Delete | PARTIAL: Try as student, Simulate class and Delete are missing |
| Launch screen (class, meeting link, participation mode) | PARTIAL |
| Live screen: join code panel, participants list with remove and connected state, Start / Lock / Cancel | PARTIAL |
| Live screen: simulation bar (Pause, Restart, Next step, Auto-play, answer correctly/wrongly) | PARTIAL: simulation panel exists, different layout |
| Live screen: "Student phones" strip mirroring every learner | MISSING |
| Live screen: instruction-slides stage with pointer | DONE (no pointer yet) |
| Control Center (multi-activity lesson control) | PARTIAL: lesson planner and run exist; not the prototype's screen |
| Results tab with saved boards and simulation results | PARTIAL: ranking and CSV; no saved boards |

## Student phone screens
| Prototype | Status |
|---|---|
| Join (code, name), avatar step | PARTIAL: avatar step uses emoji, prototype uses picture avatars |
| Lobby | DONE |
| Instruction cards screen, model example screen | PARTIAL: instruction cards done, model example missing |
| Quiz question, feedback, locked, closed, done | DONE |
| Class-activity banners (spotlight, "your turn", class answers) | MISSING |
| Confidence prompt | MISSING |
| Interview phone flow (intro, one question at a time, Answer received, switch roles, notes, finished) | DONE (0021; rendered with mock data in headless Chromium, not on devices) |
| Information gap, role-play, questionnaire, Find Someone Who, board, Match & Build phone screens | PARTIAL: work, but keep their own layout rather than the prototype's markup |


## Update 2026-12-31 (build q)
- CEFR level field added to all eight editors (saved as `level`).
- Pair editors (interview, information gap, role-play) have the prototype's "Who is it for?" section: Pair work on, other modes greyed out with a reason; Automatic pairing; Random partners (honoured when the teacher presses Make pairs); extra instructions note. Choosing pairs by hand is NOT built.
- Student phone screens for roleplay, information gap, Find Someone Who and questionnaire were rendered with mock data in headless Chromium and are readable and on-brand; they keep their own card layouts rather than the prototype's exact markup.
- Still missing: Try as student, Simulate class from the editor header, modeling examples, card decks, turn-taking and voting, confidence rating, "When does it end?" rules, picture avatars, saved boards in Results.

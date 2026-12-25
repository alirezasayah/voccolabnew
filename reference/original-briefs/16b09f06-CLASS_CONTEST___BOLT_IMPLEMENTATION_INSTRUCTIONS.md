**CLASS CONTEST — BOLT IMPLEMENTATION INSTRUCTIONS**  
  
**Mission**  
  
Build **Class Contest** as a real, deployable, full-stack classroom activity platform. The objective is to run live classes with one teacher and up to 12 learners using separate devices. Do not produce another static mockup, clickable-only prototype, or simulation that pretends to be a working multi-user product.  
  
The supplied files are the product specification. Read them before implementation. Preserve their terminology, activity rules, configuration fields, learner flows, visual identity and constraints. Do not silently replace documented rules with generic assumptions.  
  
**1. Product structure: exactly two top-level activity families**  
  
The teacher portal and Activity Library must show **exactly two** main activity families:  
  
	1.	**Answer & Check**  
	2.	**Exchange & Interview**  
  
Never create Discuss & Decide, Match & Build, Interview, Questionnaire, Role-play or any other individual format as a third top-level family. Formats are nested inside one of the two families.  
  
**1.1 Answer & Check formats**  
  
Use the corrected master activity configuration manual for the exact supported formats and rules:  
  
	●	Multiple Choice  
	●	Multiple Select  
	●	True / False  
	●	Short Answer  
	●	Sentence Completion  
  
Support the documented mixed-question behaviour, answer validation, accepted answers, scoring, penalties, hints, explanations, retries, timers, competition modes and reveal rules. Preserve the documented distinctions between question-level and activity-level settings.  
  
**1.2 Exchange & Interview formats**  
  
The corrected master activity configuration manual defines these formats under the single Exchange & Interview family:  
  
**Exchange and interview formats**  
  
	●	Interview  
	●	Questionnaire  
	●	Information Gap  
	●	Role-play  
	●	Find Someone Who  
  
**Discuss and decide formats**  
  
	●	Opinion Exchange  
	●	Open Discussion  
	●	Debate  
	●	Advice Challenge  
	●	Prediction Challenge  
	●	Collaborative Decision  
  
Discuss & Decide is a group of formats within Exchange & Interview. It is not a top-level category. Each format must have its own relevant authoring fields, validation, grouping/role rules, learner flow, progression and completion logic. Do not flatten these formats into a generic question form.  
  
Do not add Match & Build or Describe & Guess to the two-family MVP unless the product owner explicitly approves a later scope change. If another supplied legacy file describes an older or conflicting structure, follow the corrected master activity configuration manual’s two-family hierarchy.  
  
**2. First inspect the supplied files**  
  
Before writing code:  
  
	1.	Open and inspect the existing class-contest.html in full. Identify its working interactions, activity types, configuration fields, competition modes, timers, scoring, feedback, previews and existing data structures.  
	2.	Read the corrected Class Contest - Activity Configuration Settings and Logic.md from beginning to end. This is the authoritative specification for the two-family hierarchy, common authoring, activity settings, validation, session logic, scoring, privacy and acceptance tests.  
	3.	Read Class Contest - Learner Mobile Experience Visual Identity and Gamification.md from beginning to end. Use it as the primary specification for the learner experience and the five Exchange & Interview formats it covers.  
	4.	Read Class Contest Exchange & Interview.md and the individual manuals for Interview, Questionnaire, Information Gap, Role-play and Find Someone Who. Use them for detailed format-specific content, task construction, private information, role assignment, progression and learner behaviour.  
	5.	Read Class Contest - Discuss and Decide - Activity Configuration Settings and Logic.md, Class Contest - Discuss and Decide - Learner Mobile Experience Visual Identity and Gamification.md, and Class Contest - Discuss and Decide - Claude Implementation Brief.md. These define the six Discuss & Decide formats, which belong inside Exchange & Interview.  
	6.	Read Class_Contest_Match_and_Build_Complete_Manual.md, the Match & Build manuals and the universal activity framework research only as background/reference. Do not promote Match & Build to a main category or add it to the MVP without approval.  
	7.	Inspect all supplied learner UI reference images and the a_comprehensive_class_contest_visual_identity_an.png visual identity board. Use the images as design references, not as static screens or backgrounds.  
	8.	Read Design Class Contest App.txt as historical teacher-workflow context, but do not follow its obsolete suggestion of additional top-level categories. The corrected two-family structure takes precedence.  
  
Create a short **File-to-Feature Implementation Map** before coding. It must list each source file, the features/rules it controls, and the application component or workflow where those requirements will be implemented. Identify conflicts instead of silently guessing. Use the authority rules in this prompt to resolve known hierarchy conflicts.  
  
**3. Product boundary: Class Contest is not an audio/video classroom**  
  
Class Contest manages activity creation, tasks, questions, pair/group assignments, submissions, timers, scoring, progress, feedback, results and teacher controls.  
  
The live audio/video class is hosted externally, for example by BigBlueButton, Google Meet or another service selected by the teacher.  
  
Implement only this external-meeting workflow in the MVP:  
  
	●	Teacher can optionally save a meeting provider label and meeting URL for a class or session.  
	●	Teacher sees a clear **Open audio class** action.  
	●	Learners see the meeting link only if the teacher enables sharing.  
	●	The meeting opens in a separate tab/window.  
	●	A Class Contest join code grants access to the Class Contest session only. It does not sign a learner into the external meeting.  
	●	For pair/group speaking tasks, Class Contest shows the assignments, roles and instructions. The teacher manages actual audio breakout rooms in the external meeting platform.  
  
Do not build WebRTC, LiveKit, microphone transport, video streaming, call recording, audio recording, automatic transcription or speech assessment. Do not claim to know whether learners actually spoke in the external meeting. A browser speech-recognition demo in the old HTML is not a classroom audio feature and is not required for the first release.  
  
**4. Two separate portals, one shared live session**  
  
**4.1 Teacher portal — desktop-first**  
  
Build a secure teacher application with:  
  
	●	Teacher sign-in/sign-out.  
	●	Dashboard for classes, activity library, upcoming/live sessions and recent results.  
	●	Activity Library showing only the two top-level families.  
	●	Family-specific format selection and configuration workflows.  
	●	Create, edit, duplicate, archive/delete, preview, validate and save Draft/Ready activities.  
	●	JSON import/export where supported by the existing prototype/manual.  
	●	Class and learner roster management suitable for the pilot.  
	●	Session setup and optional external meeting link.  
	●	Waiting room with join code, shareable URL, optional QR code, participant list and connection state.  
	●	Live control room with current task/question, timer, progress, submissions, scores and appropriate teacher controls.  
	●	Session history and saved results.  
  
Keep the teacher interface information-dense and efficient. It is a control panel, not a gamified learner screen.  
  
**4.2 Learner portal — mobile-first**  
  
Build a separate learner-facing route and layout, optimized for iPhone Safari and Android Chrome. Do not simply shrink the teacher interface.  
  
Required learner flow:  
  
	1.	Join by session code or invitation link.  
	2.	Enter a display name (guest participation is sufficient for the first pilot).  
	3.	Enter a waiting room until the teacher starts.  
	4.	Receive the activity introduction and instructions.  
	5.	Complete the correct format-specific learner experience.  
	6.	Submit or save responses and receive server-confirmed status.  
	7.	See feedback, answers, scores or rankings only when the teacher/session settings permit them.  
	8.	Reach a completion screen.  
	9.	Reconnect after refresh/network loss without creating a duplicate participant or losing accepted work.  
  
Learner UX rules:  
  
	●	One clear action at a time.  
	●	Progressive reveal: show only the current question, mission, role, prompt or card.  
	●	Distinct interaction pattern for each format; no generic form for every activity.  
	●	Compact header with activity name, partner/role where relevant, progress and timer only when enabled.  
	●	Optional useful expressions, vocabulary, sentence starters and hints in a collapsed help area.  
	●	Large touch targets and a stable primary action near the bottom of the screen.  
	●	Clear progress and submission states.  
	●	Never expose private role information, another learner’s private responses or answer keys before authorized reveal.  
	●	Drag-and-drop must never be the only way to interact.  
  
Use the exact screen flows and states in the learner manuals. In particular, implement the documented learner journeys for Interview, Questionnaire, Information Gap, Role-play and Find Someone Who. Use the Discuss & Decide learner manual for its six formats.  
  
**5. Visual identity**  
  
Use the supplied learner-screen references and visual identity board as the visual direction. Do not embed reference images as entire screen backgrounds or use them instead of functional UI.  
  
Core visual system:  
  
	●	Deep navy as the main brand/background colour.  
	●	Coral red for primary actions and important active states.  
	●	Warm yellow for progress, points and rewards.  
	●	Purple for secondary categories and illustrations.  
	●	White/soft neutral content cards.  
	●	Rounded cards, tactile buttons, clear hierarchy and restrained game-show energy.  
	●	Poppins for English and Vazirmatn for Persian.  
	●	Consistent semantic design tokens and reusable components.  
  
Teacher portal: clean, compact, professional desktop dashboard.  
Learner portal: visually engaging, mobile-first, task-centred experience matching the supplied phone-screen references.  
  
Use the generated identity board a_comprehensive_class_contest_visual_identity_an.png plus the original learner references as design guidance. Reuse supplied image assets when appropriate; do not invent brand elements that conflict with the board.  
  
**6. Activity authoring architecture**  
  
Separate reusable activity templates from live session instances.  
  
Teacher authoring workflow:  
Activity Library → select Answer & Check or Exchange & Interview → select a format → enter common information → enter format-specific content → configure format-specific settings → preview learner experience → validate → save Draft or Ready.  
  
Use progressive disclosure. Show only settings relevant to the selected family, format and response type. Do not force irrelevant fields on the teacher.  
  
Support common operations where appropriate:  
  
	●	Add/edit/duplicate/delete/reorder questions, prompts, roles, stages, options and task items.  
	●	Save drafts and resume later.  
	●	Validate required fields before marking Ready.  
	●	Preserve entered content when validation fails or the teacher changes editor steps.  
	●	Preview teacher configuration and each learner role on a phone-sized viewport.  
	●	Duplicate an activity and edit a copy.  
  
When a teacher launches an activity, create an immutable snapshot of the activity content and settings. Later edits to the library template must not change an active or completed session.  
  
**7. Live session workflow**  
  
Teacher:  
  
	1.	Sign in.  
	2.	Select a Ready activity or assemble a session from saved activities.  
	3.	Select a class or start an ad-hoc session.  
	4.	Optionally add an external meeting link.  
	5.	Review session settings.  
	6.	Create the session in lobby state.  
	7.	Share a unique join code/link.  
	8.	See actual learners join.  
	9.	Lock joining, remove participants or prevent re-entry where supported.  
	10.	Start and control activities.  
	11.	Monitor real submissions and progress without refreshing.  
	12.	Reveal answers/feedback/results according to configured rules.  
	13.	End the session and retrieve saved results later.  
  
Learner:  
  
	1.	Join with code/link and display name.  
	2.	Wait in the lobby.  
	3.	Receive the activity when started.  
	4.	Submit real responses.  
	5.	Receive confirmation only after the server accepts and saves the response.  
	6.	See authorized feedback/results.  
	7.	Reconnect and restore canonical session state.  
  
Support up to 12 learners in the initial pilot. Design the schema so multiple teachers and classes can be supported later.  
  
**8. Backend and production requirements**  
  
Use a real backend. Preferred stack:  
  
	●	React + TypeScript frontend.  
	●	Supabase Postgres for persistent data.  
	●	Supabase Auth for teacher authentication.  
	●	Supabase Realtime for session events and participant presence.  
	●	Supabase Storage for uploaded activity images/assets.  
	●	Secure Edge Functions or database functions/RPCs for privileged operations, validation and scoring.  
  
Do not use localStorage as the database. It may store harmless UI preferences only.  
  
Create and apply database migrations. Document the schema. At minimum model:  
  
	●	teacher profiles  
	●	classes and class memberships  
	●	activity templates and versions  
	●	family and format identifiers  
	●	questions/tasks/prompts/options/roles/stages  
	●	private answer keys and accepted-answer rules  
	●	sessions and immutable activity snapshots  
	●	session participants and secure guest identity tokens  
	●	pair/group assignments  
	●	submissions/responses  
	●	score events/results  
	●	session event log  
  
Use normalized tables for core entities. JSONB may hold format-specific configuration where it is genuinely useful. Store uploaded files in Supabase Storage and reference their paths.  
  
**Server authority and realtime**  
  
Postgres is the source of truth. Use private Realtime channels for session events and Presence for connection status. On reconnect, fetch canonical state from the database before resuming the channel.  
  
The server/database must be authoritative for:  
  
	●	session state and current activity/stage/question  
	●	timer deadlines  
	●	accepted submissions and timestamps  
	●	correctness and scores  
	●	answer/feedback reveal state  
	●	ranking and completion status  
  
Clients send commands; they must not directly set scores, correctness, winner, session status or current question index. Validate every command against current session state and caller permissions. Use idempotency keys/unique constraints to prevent duplicate submissions. Reject responses after a question/session deadline or after the teacher closes the response window, according to the activity rules.  
  
**Security**  
  
	●	Enable Row Level Security on every exposed table.  
	●	Teachers can access only their own classes, activities and sessions.  
	●	Learners can access only the session they joined, their own participant identity and submissions, and explicitly public session fields.  
	●	Learners must never read private answer keys.  
	●	Learners cannot update their own scores, roles, group assignment, session status or evaluation fields.  
	●	Other learners’ submissions remain private unless a teacher-authorized reveal explicitly exposes permitted information.  
	●	A join code never grants teacher permissions.  
	●	Use secure guest participant tokens; do not treat a display name as authentication.  
	●	Keep Supabase service-role/secret keys server-side only.  
	●	Validate and rate-limit join attempts and submission payloads.  
	●	Do not record learner audio/video.  
  
**9. Importing existing prototype content**  
  
Inspect the old HTML’s localStorage structures and any activity JSON formats. Provide a safe import/export path for moving reusable activity templates into the new database. If the deployed app cannot access the old browser’s localStorage, provide a clear JSON export/import workflow. Validate imports and report invalid/skipped records. Never import dummy students or simulated submissions as real users or real class results.  
  
Do not embed the old HTML in an iframe and call it a rebuild. Reimplement its useful behaviour in maintainable React components and server-backed services. Preserve its working activity settings and behaviour unless the corrected manuals explicitly supersede them.  
  
**10. Delivery phases**  
  
Build in phases, but keep the architecture capable of supporting both families.  
  
**Phase 0 — source audit and implementation map**  
  
	●	Read all required files.  
	●	Map existing HTML features to the new components.  
	●	Map each activity format to its authoring workflow, learner screens, data model and tests.  
	●	Identify unresolved conflicts or missing specifications.  
	●	Do not start by generating decorative screens.  
  
**Phase 1 — real end-to-end Answer & Check**  
  
	●	Teacher authentication.  
	●	Activity creation and saving for all five documented question formats.  
	●	Session creation and join code.  
	●	Real learner join from a separate phone/browser.  
	●	Live question delivery and submissions.  
	●	Server-side validation/scoring and authorized reveal.  
	●	Teacher progress monitoring.  
	●	Reconnect and saved results.  
  
**Phase 2 — Exchange & Interview core formats**  
  
Implement complete authoring and learner flows for Interview, Questionnaire, Information Gap, Role-play and Find Someone Who, using the supplied manuals. Include private role/content handling and grouping logic.  
  
**Phase 3 — Discuss & Decide formats**  
  
Implement Opinion Exchange, Open Discussion, Debate, Advice Challenge, Prediction Challenge and Collaborative Decision as formats nested inside Exchange & Interview, using their dedicated manuals. Do not create a third family.  
  
**Phase 4 — hardening and pilot readiness**  
  
	●	Test on two or more real devices and browsers.  
	●	Test with 12 learner participants.  
	●	Test reconnects, duplicate submissions, late submissions, locked sessions and teacher controls.  
	●	Verify RLS and private answer-key access.  
	●	Verify the meeting link is external and independent from Class Contest.  
	●	Verify saved sessions/results survive refresh and sign-out/sign-in.  
  
Do not label a phase complete based only on screenshots or local simulation. If a format is not fully implemented end-to-end, mark it clearly as **Coming soon** or keep it disabled. Never present a simulation as a real feature.  
  
**11. Definition of done**  
  
The first release is ready for a real class only when:  
  
	●	There are exactly two top-level activity families.  
	●	Teacher can sign in and create a real activity.  
	●	Teacher can start a session and share a join code.  
	●	At least one learner can join from a separate device as a real participant.  
	●	Up to 12 learners can join the same session.  
	●	Teacher can launch an Answer & Check activity and see real submissions update live.  
	●	Responses, progress and results persist in the database.  
	●	Scoring and answer reveal are controlled and validated server-side.  
	●	Refresh/reconnect restores the learner’s state without duplication.  
	●	Learner screens match the mobile-first design references and activity-specific manuals.  
	●	No classroom audio/video transport is built into Class Contest; external meeting links work as specified.  
	●	RLS prevents learners from accessing teacher controls, private answer keys or other learners’ private data.  
	●	A concise setup/deployment guide explains environment variables, Supabase setup, migrations, deployment and pilot testing.  
  
**12. How to work in Bolt**  
  
Do not attempt to implement the entire system in one unreviewed code dump. First inspect and map the files. Then implement the foundation and Phase 1 end-to-end. Run the application, fix build/type/runtime errors, test teacher and learner flows in separate browser contexts, and only then proceed to the next phase.  
  
At each phase, report:  
  
	●	What is implemented and genuinely working.  
	●	Which source-file requirements were covered.  
	●	Which tests were run and their outcomes.  
	●	What remains incomplete or blocked.  
	●	Any decisions that require product-owner approval.  
  
Do not invent missing product rules. If a necessary detail is absent or two source files genuinely conflict, identify the exact conflict and ask for a decision rather than silently making up behaviour.  

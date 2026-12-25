# KNOWN_LIMITATIONS

- **KL-01** The React/Vite app has never been installed, built or run in a browser. Only an offline type-check with stub typings passed. Expect real compile/runtime fixes on first build.
- **KL-02** No real Supabase project was used. Database logic was tested on a local PostgreSQL 16 with a *stub* of Supabase `auth`/`storage`/roles. Real Supabase Auth, anonymous sign-in, Realtime delivery under RLS, and Storage were not exercised.
- **KL-03** The prototype (`reference/prototype/class-contest.html`) is an in-page simulation with simulated phones and bots; it is not connected to any backend.
- **KL-04** Server launches only: Quiz; Interview, Questionnaire, Fast Sentence Writing, Collaborative Board. Information Gap, Role-play, Match & Build and the remaining formats are in the prototype only. Role-private content is not modelled in the DB yet.
- **KL-05** SQL grader has no format-aware date equivalence (differs from the TS/prototype grader on 8 date cases).
- **KL-06** Board UI in React: no drag/move, connectors, voting or live updates yet.
- **KL-07** Whole-Class UI in React not built (server RPCs exist).
- **KL-08** No Edge Functions, captcha, email templates, backups/monitoring, load or multi-device tests.
- **KL-09** Image upload UI to private Storage not built; content images ≤300 KB policy.
- **KL-10** Mockups were reviewed in earlier passes; pixel-level conformance of the React UI is untested.
- **KL-11** Seed activities are generated from the prototype library; they are examples, not curated lesson content.
- **KL-12** The prototype's 'Export library (JSON)' button uses a browser download; inside the claude.ai artifact viewer downloads are blocked, so it only works when the HTML file is opened directly.
- **KL-13** Control Center exists only in the prototype simulation; see CONTROL_CENTER.md for the full list of unbuilt parts (backend multi-activity sessions, realtime pointer, Describe & Guess, Discuss & Decide, live pair reassignment, reset attempt).
- **KL-14** Learner screen preview shows session-derived state plus simulated-phone drafts only; no real device state channel (see CONTROL_CENTER.md).
- **KL-15** AI Lesson Planner: the interpreter/generator is an offline rule-based baseline, NOT an AI model; it recognises the English phrasings covered by tests/planner and turns everything else into teacher-led stages. No LLM provider, edge function or key exists; nothing has been tested against a real model.
- **KL-16** AI Lesson Planner has no teacher UI (spec only, docs/ai-lesson-planner/11). Saving/approving/running lessons is DB-tested through SQL only; "add lesson to live session" and execution tracking against a live activity are not met (needs Phase 1b).
- **KL-17** Pedagogy audit is heuristic; simulations are deterministic engine/contract checks, not classroom simulations. Builders for info-gap, role-play, domino, sentence-build and sort-it content do not exist, so those tasks are generated as `needs_content`.

# FINAL_HANDOFF
**Is it production-ready? No.** The database layer is the most verified part; the React app has never been built or run.

## Genuinely working (verified here)
- Postgres schema, default-deny RLS, server-authoritative RPCs (join, start, questions, submit, reveal, leaderboard, board, groups) on local PostgreSQL 16 with stub auth: 90 DB checks.
- Grading engine in TypeScript (20 tests; matches the prototype on 158 cases); SQL grader matches except dates.
- Prototype (in-page simulation) regression suite, plus a Control Center simulation test (49 checks).
## Written but unverified
- React/Vite app (teacher login/home/quiz editor/live control; learner join/play), only type-checked against stubs.
## Simulated / prototype-only
- Info-gap, role-play, Match & Build, whole-class UI, board interactions, all bots/phones.
## External configuration still required
See HANDOFF_CHECKLIST.md (Supabase project, anonymous sign-ins, env vars, SMTP/captcha, teacher users).
## Exact next steps in Bolt.new
1. Follow BOLT_LAUNCH.md steps 1–6; fix first-build errors.
2. Run TESTING_AND_ACCEPTANCE manual items 1–8 with two real devices.
3. Answer UNRESOLVED_DECISIONS U-01…U-07.
4. Continue ROADMAP phases.

## AI Lesson Planner status (Dec 18)
Built and tested: capability registry generated from code, rule-based planner pipeline with traceability, capability gaps, audits, simulation, bounded repair, lessons persistence (0007). Not built: teacher UI, LLM provider/edge function, live-session launch of lessons. Read docs/ai-lesson-planner/14-bolt-new-handoff.md.

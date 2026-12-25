# IMPLEMENTATION ROADMAP
**Phase 0 – make it run (first):** install, build, fix compile errors, run against real Supabase, verify anonymous join, RLS with real JWTs, realtime delivery.
**Phase 1 – Answer & Check end to end:** quiz live session on 2+ phones; reveal/leaderboard; reports; timing at network latency. Add remaining A&C formats (short answer, fill-in, matching, etc.) to `cc_launchable` and the editor, reusing the engine.
**Phase 2 – Exchange & Interview:** interview + questionnaire UI, info-gap/role-play with private role content table (never in the shared snapshot), pairing/groups via `set_groups`, whole-class UI over existing RPCs.
**Phase 3 – Board and Match & Build:** board realtime, move/connect/vote, moderation; Match & Build server format.
**Phase 4 – Hardening:** SQL date equivalence (KL-05), Storage upload UI, captcha/rate limits, Edge Functions if needed, backups, monitoring, load test with a real class size, accessibility and RTL pass, multi-device Playwright suite.

**Phase 1b – Control Center on the backend:** migration for `session_activities` (position, status, instance config, per-instance keys), RPCs for add/reorder/remove/skip/jump, `send_feedback` (separate from points), realtime broadcast channel for pointer and slide position (not stored), React Control Center ported from the prototype, then multi-device tests.

**Phase 5 – AI Lesson Planner (partly done):** done: capability registry generated from code, planner pipeline (baseline), audits, simulation, lessons migration 0007 with tests. Open: teacher UI, edge function + real LLM provider (server side only), full Lesson JSON Schema, content builders for private-information formats, multi-activity sessions (Phase 1b) to run lessons live.

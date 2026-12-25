# 12 API and backend contracts

Implemented and DB-tested (supabase/tests/13_lessons.sql): `save_lesson`, `set_lesson_status`, `duplicate_lesson`, `start_lesson_run`, `record_lesson_stage`, `end_lesson_run`; reads via RLS (owner teacher only); direct DML denied; learners and other teachers see nothing.
Designed, not implemented: edge function `POST /functions/v1/plan-lesson {source, runtime}` -> `{lesson, audit}` that calls an LLM provider server-side (key in function secrets only) and then runs `generateLesson` validation, authenticating as a teacher and rate limiting. Neither the function nor any provider exists.
Rule enforced in SQL: approval requires a non-failed, audited lesson; editing resets approval; runs only for approved lessons.

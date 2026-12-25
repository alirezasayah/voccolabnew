# 07 Lesson data model

TypeScript: `src/planner/types.ts` (`Lesson`, `Stage`, `TaskConfig`, `Trace`, `CapabilityGap`, `AuditReport`). SQL: migration 0007 `lessons` (owner, title, status draft|approved|archived, source_text, structure jsonb, audit jsonb, audit_status, registry_version, generator_kind, version) and `lesson_runs` (lesson, session optional, status, stage_progress jsonb).
Stage = id, order, type, title, optional, sourceStepIds, teacherInstructions, studentInstructions, minutes, task (capabilityId, family, format, mode, config = a full activity object, contentStatus) or null, interaction needs, completion.
Task config is embedded (an "instance") rather than referencing a library activity; referencing an existing activity and per-stage overrides are NOT implemented. Not implemented either: separate tables for stages and source steps (they live in `structure`), objectives/target-language extraction (empty arrays), per-stage execution records beyond `stage_progress`.

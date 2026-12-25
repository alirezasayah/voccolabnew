# 11 Teacher workflow and UI (specification only, NOT BUILT)

Flow: paste plan -> Analyse (steps and interactions shown) -> Generate -> Review report (coverage n/n, gaps, content needed, warnings) -> edit stages (reorder, change mode, fill content) -> Save (save_lesson) -> Approve (blocked when audit failed/unaudited) -> Run (start_lesson_run) -> stage progress.
UI needs: source/trace side-by-side view; per-stage card with capability, mode, "needs content" form; gap list with plain-language reasons; "add to live session" which maps stages into the Control Center sequence.
Status: **no planner UI exists in the prototype or React scaffold.** "Add to live session" needs multi-activity server sessions (Phase 1b) and is not met. A teacher cannot use the planner today except through code/tests.

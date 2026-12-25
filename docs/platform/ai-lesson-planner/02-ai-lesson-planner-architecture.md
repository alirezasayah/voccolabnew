# 02 Architecture

Pipeline (src/planner/pipeline.ts): `provider.analyse` -> `planTasks` -> `matchTask` per task -> `buildLesson` (stages, traceability, gaps) -> `audit` + `simulate` -> bounded repair loop (max 3) -> `AuditReport`.

| Component | File | Baseline implementation |
|---|---|---|
| Interpreter | interpreter.ts `splitSteps`, `classify` | Rule-based regex. **Not AI.** |
| Decomposer | interpreter.ts `decompose`, planner.ts merge rules | Rule-based |
| Interaction Planner | planner.ts + `classify` -> `Needs` | Participation, cooperation, interaction, workspace, teacher role, selection, hidden info, answer key decided before any format |
| Capability Matcher / Settings Resolver | matcher.ts | Hard constraints first (participation, hidden info, shared workspace, selection, runtime), rank second, else capability gap |
| Generator | generator.ts | Builds activity config from source text only; missing content -> `needs_content` |
| Auditor / Simulator | audit.ts, simulator.ts | 4 audit layers; deterministic scenarios |

Provider boundary (provider.ts): `LessonProvider.analyse(source) -> {steps, actions}`. A real LLM provider replaces the interpreter; its output is untrusted and schema-checked by `validateProviderOutput` (tested). The LLM call must run server-side (edge function); no key may reach the browser. **No LLM provider is implemented or tested.**
The registry is loaded at run time (`loadRegistry`); no activity list is hardcoded in the planner except the kind->candidate mapping in matcher.ts (see 05 for what is and is not registry-driven).

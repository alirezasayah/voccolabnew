# 01 Existing system audit (done before any planner code was written)

Facts below come from the code in this package, not from memory.

| Area | What exists | Where |
|---|---|---|
| Activity families / formats | Answer & Check: quiz (mc, ms, tf, sa, sc). Exchange & Interview: interview, questionnaire, find-someone-who, info-gap, role-play, shared board. Match & Build: pairs, domino, sentence build, sort-it, memory | prototype `EXF`, `MBF`, `CM`, `PM_SUP` |
| Participation modes per format | quiz solo/class; interview pair/group/class; infogap and roleplay pair/group; questionnaire solo/pair/group/class; fsw pair/group/class; board class; Match & Build solo/group | prototype `PM_SUP` |
| Planned, no engine | Opinion Exchange, Open Discussion, Debate, Advice Challenge, Prediction Challenge, Collaborative Decision, Describe & Guess | prototype `SOON` |
| Server-launchable | answer_check/quiz and exchange_interview interview, questionnaire, fsw, board only | `cc_launchable()` in migration 0004 |
| Lessons as objects | **Did not exist.** Activities, sessions and (prototype only) a session sequence existed; no lesson, stage, trace or audit entity | n/a |
| Multi-activity sessions | Prototype only (`PL` Control Center). Server sessions run one activity (KL-13) | CONTROL_CENTER.md |
| AI integration | **None.** No provider, no key, no edge function. This environment has no network | n/a |
| Capability list | Was scattered in prototype constants; there was no registry | -> `src/planner/registry/` |

Consequences for the design: the registry has to be generated from this code; "available" has to mean server-launchable; lesson tasks can only be *launched* once multi-activity sessions exist (Phase 1b).

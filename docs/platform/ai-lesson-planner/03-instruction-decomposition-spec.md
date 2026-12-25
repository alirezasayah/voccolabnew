# 03 Instruction decomposition

1. `splitSteps`: lines -> numbered/bulleted units -> sentences (split after `.` or `!`, never after `?`, so a question list stays one step). Option lines (`a)`) and `Answer:` lines attach to the previous step. Headings become `section`. Each step gets `S<n>` and `optional` (if time / extension / early finishers / homework).
2. `classify` -> `Needs` per step (see 04).
3. `planTasks` merges steps into tasks: same kind + participation merge; a single setup step ("Write... / Show... / Read...") or an unclassified setup line before an interactive step is absorbed into it; "Monitor / give feedback / correct" after an interactive step is absorbed; "x - y" lines after a matching step attach to it; optional and required steps never merge.
4. Every step receives a `Trace {decision, destination, explanation}` with decision one of separate_task, included_in_task, teacher_led, optional_extension, unsupported. The auditor fails the lesson if any step has no trace (tested by deleting a trace).
Known weakness: the rules recognise English teacher-book phrasing only for the patterns in the tests; unrecognised instructions become teacher-led stages (never dropped), which is safe but not smart.

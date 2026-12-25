# UNRESOLVED_DECISIONS (owner input needed)

| ID | Question | Why it matters | Default used meanwhile |
|---|---|---|---|
| U-01 | Confirm Match & Build is a third top-level family (D-01), or should it be folded into the two documented families? | Affects dashboard, library filters, schema check. | Third family. |
| U-02 | Account model for teachers: email+password only, magic link, or Google sign-in? Is teacher sign-up open or invitation-only? | Decides auth settings and who can create content. | Email+password; `profiles.role` defaults to `teacher`. **Open sign-up is NOT recommended** – set role manually or disable sign-ups. |
| U-03 | Anonymous sign-in abuse policy: captcha required? Max participants per session (default in schema), retention period for learner data. | Privacy, abuse. | Rate limit 20 join attempts/10 min; no retention job. |
| U-04 | Date answers: should "5 March" equal "05/03"? Locale-dependent (day-first vs month-first). | KL-05 gap in SQL grader. | Exact normalised text in SQL; TS/prototype are format-aware. |
| U-05 | Which formats must be live first for the pilot beyond Quiz (Phase order in ROADMAP)? | Scope of next sprint. | Roadmap order. |
| U-06 | Persian/RTL: which screens must be fully localised for launch? | Font + dir handling exists; copy not translated. | English UI. |
| U-07 | Data export/privacy: may learner names be shown in reports exported by the teacher? | Compliance. | Names visible to owning teacher only. |
| U-08 | The Control Center brief lists five systems incl. Discuss & Decide and Describe & Guess as top-level. Earlier decisions: three families, Discuss & Decide only a group of formats inside Exchange & Interview. Which structure is final, and what are the rules/formats of Describe & Guess (turns, secret targets, scoring)? | No engine can be built without the rules. | Neither built; no controls shown. |

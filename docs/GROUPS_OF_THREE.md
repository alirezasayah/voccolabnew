# Groups of three (product decision 2)

Applies to **Role-play** and **Information Gap**. Interview keeps its two roles; every other activity type is untouched.

## What changed
Roles used to be fixed to two values (`A`/`B`) in about 25 places, and a trio got A, B, A silently. Roles are now `A`, `B`, `C`, and how many exist comes from the **activity**:

| Activity defines | Group of 2 | Group of 3 | Group of 4+ |
|---|---|---|---|
| 3 roles / 3 information sets | A, B (no one is given a role nobody else holds) | **A, B, C: every learner has their own** | cycles A, B, C, A … so every role is present |
| 2 roles / 2 information sets | A, B | A, B, **A**: the third learner shares the first role (never excluded, never empty) and is told "You share this role with X." | A, B, A, B … |

- Role-play: add or remove a third role in the editor (button under the setting card). Each role needs a name and a goal; more than three is refused.
- Information Gap: optional **Role C name** and **Owner C** on fields. With three sets each learner is missing exactly the other two sets, and the task is complete when all of them are collected (the existing check, generalised). A named third role must own at least one field; a field owned by C needs a name.
- **Rotation:** pressing Shuffle rotates the roles inside each group (offset = shuffle count), still one of each.
- The editor tells the teacher what happens with a trio: "Two roles: in a group of three, the third learner shares the first role. Add a third role to give everyone their own."
- Private-information leak detection (simulations) now checks the private lines of **all** the other roles.
- Teacher live table, report and results name each learner's role (Role C included).

## Decision for you
With only two roles defined and a trio, I chose "the third learner shares the first role and is told so". That is what the app did before (silently) and it satisfies "never excluded, never waiting", but two learners then hold the same private information. Alternatives: block starting a trio unless three roles exist, or make the third learner an observer with a rating task. I did not pick either without asking.

## Not changed / limits
- A single learner left alone (class of 1) still sees "Waiting for a partner".
- Rotation is by Shuffle only; there are no repeated rounds with swapping roles (Interview's reciprocal swap is separate and unchanged).
- Role-play peer ratings still ask each learner to rate "your partner(s)"; with three learners the wording and screens were not changed or separately tested beyond rendering.

Files: `public/trios.js`, build patch 14. Tests: `tests/e2e-trios.cjs` (22 checks, emulated Chromium; phones are the app's simulated frames).

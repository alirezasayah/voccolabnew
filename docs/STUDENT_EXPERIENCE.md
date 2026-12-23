# Student experience (prototype, as built)

Root cause of the old problem: the join flow showed the code twice (a "Connect" screen, then a second screen with another code field, "Use code" and name field), the phone page used a leftover navy background while the activity used the new purple palette, and answer options rendered dark text on a dark card because a teacher-side `.opt` style leaked into the phone. Together they read as a settings form, not a classroom screen.

## Joining: one step at a time (real phones and simulated phones behave the same)
Progress dots show 3 steps. The code and the name are **never on the same screen**.
1. **Join a class**: logo, "Join a class", one code field, **Continue**. The code is validated against the live class: a wrong code, a class that has not started or one that has ended shows "We could not find an open class with code N. Check the digits, or ask your teacher whether the class has started. The class may also have ended." with the code field still there to try again. (A 6 s grace period lets a reconnecting teacher page appear before this message.) An invitation link `?join=CODE` skips this step because the code is already valid.
2. **What's your name?**: heading, one nickname field, **Continue** (disabled while empty). Names need at least one letter or number; a name already used in the class is refused with a suggestion. The code is shown as "Joining class N" but is not editable (simulated phones also offer "Change code").
3. **Choose your avatar**: optional, with a clear **Skip for now**; never blocks entry (real phones: existing picker; simulated phones: a grid of the same 18 avatars).
4. **Classroom**: waiting screen or the running activity.

Refresh: the validated code is kept (sessionStorage `cc_code`, stored only after the relay confirmed a teacher), so a refresh on the name step returns to the name step, and a refresh after joining returns as the same participant. Tested.

## Later screens
5. **Waiting**: "You're in!" until the teacher starts.
6. **Live activity**: the activity fills the screen. Only a small avatar button exists (player card). Toasts for coins, levels and badges never cover the question. Teacher-led slides are drawn in the shared canvas (see `REALTIME_INTERACTIONS.md`).
7. **Results**: the activity's own results, then a short strip (Victory only for ranked quizzes, otherwise "Activity complete").
8. **No live class** (class ended, or returning visitor): "You're not in a class right now", primary "Join a class", small Profile and Settings buttons.
Students only enter through a teacher-provided code, link or QR; there is no public class discovery.

## Implemented in
`public/live.js` (showJoin, badCode, showIdle, openSettings), `build/phjoin.js.txt` + `build/make-index.cjs` patch 7 (simulated-phone code/name/avatar steps, name validation, duplicate check), `public/avatar-picker.js`, `public/brand.css`. Tested in `tests/e2e-live-classroom.cjs` (B1-B16) and `tests/e2e-student-cursor.cjs` (emulated phones, no physical devices).

## Not done
- QR code: not generated (no QR library available here); the link and code work. Planned.
- Account-based "log in again" and the end-of-class "create account" prompt: see `USER_AUTHENTICATION_AND_IDENTITY.md` (proposal only).
- Real-device (iOS Safari/Android) verification.
- Teacher-created invitation link UI beyond the existing join URL shown in the teacher banner.

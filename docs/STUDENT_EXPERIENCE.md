# Student experience (prototype, as built)

Root cause of the old problem: the join flow showed the code twice (a "Connect" screen, then a second screen with another code field, "Use code" and name field), the phone page used a leftover navy background while the activity used the new purple palette, and answer options rendered dark text on a dark card because a teacher-side `.opt` style leaked into the phone. Together they read as a settings form, not a classroom screen.

## Screens
1. **Join a class** (first visit, no code): logo, one code field, one "Join a class" button, one-line explanation. No dashboard, profile or settings. A bad code shows a clear message.
2. **Choose your name** (also the landing screen of an invitation link `?join=CODE`, code prefilled): "Step 1 of 2", short heading, "Your teacher and classmates will see this name.", one field, class code shown. A name already used in the class is refused with a suggestion.
3. **Choose an avatar** (existing picker, skippable, "I'll do this later"): shown right after joining, can be changed later from the profile.
4. **Waiting**: "You're in!" with class guidance until the teacher starts.
5. **Live activity**: the activity fills the screen (instructions, questions, boards, timers, groups). Only a small avatar button (top right) exists; it opens the player card. Toasts for coins, levels and badges never cover the question.
6. **Results**: the activity's own results screen, then a short strip (Victory only for ranked quizzes, otherwise "Activity complete").
7. **No live class** (after a class ended, or a returning visitor): "You're not in a class right now", primary "Join a class", small Profile and Settings buttons. Profile = player card (level, Trophy Room); Settings = sound on/off, change avatar.

## Implemented in
`public/live.js` (showJoin, showIdle, openSettings), `build/make-index.cjs` (name step, duplicate check, coin labels), `public/brand.css`. Tested in `tests/e2e-student-cursor.cjs` (emulated phones).

## Not done
- QR code: not generated (no QR library available here); the link and code work. Planned.
- Account-based "log in again" and the end-of-class "create account" prompt: see `USER_AUTHENTICATION_AND_IDENTITY.md` (proposal only).
- Real-device (iOS Safari/Android) verification.
- Teacher-created invitation link UI beyond the existing join URL shown in the teacher banner.

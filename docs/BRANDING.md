# VOCCO Lab branding and avatar system (what is built, what is not)
Source of truth for look and wording: the VOCCO Lab brand guide supplied by the owner. The approved prototype in `src-prototype/` is **never edited**; the brand is applied when `build/make-index.cjs` builds `public/index.html` (patches fail the build if their target is missing).

## Built and tested (tests/e2e-avatar.cjs, executed)
- Product name **VOCCO Lab** everywhere the prototype said "Class Contest" (page title, teacher header, phone header, Control Center bar).
- Logo: supplied VOCCO Lab logo (symbol in headers, full logo on the avatar screen). Files in `public/brand/`.
- Palette remapped to the brand: Electric Violet #813FFF (primary), Deep Purple #35136F, Midnight #171321, Soft White #F8F7FC, Coin Gold #FFC857, Success Green #38C98B. Fonts: Inter + Vazirmatn.
- **Mobile avatar selection** (`public/avatar-picker.js`, `public/brand.css`): shown on the phone right after the learner has entered the class with their name. One large avatar, swipe carousel (native scroll-snap), previous/next arrows, 18 preset avatars cropped unchanged from the supplied artwork (`public/avatars/a01..a18.png`), no age/gender/demographic labels, purple selection glow, "Upload your photo" (resized to a 96 px JPEG on the phone), "Continue", and "I'll do this later" (never blocks entry; initials stay as the default picture). Choice is remembered on that phone and re-sent after a reload; the round avatar button at the top right of the phone reopens the picker to change it.
- Avatars appear wherever the prototype showed initials (phone lists, rankings, teacher participant lists).
- Switch the prompt off with `CC_AVATAR_PROMPT=0` (server env) or `avatarPrompt:false` in `config.js`.

## Added in the second branding pass (tests/e2e-brand.cjs; only the checks listed there were executed)
- Teacher vocabulary: tabs/headings now read Challenge Library, Lab Control, Live Arena (build-time string patch; Students/Classes/Settings/Results keep their names).
- Coins wording on learner-facing and results labels ("Your coins", "Team coins", results column "Coins"); gold #FFC857 coin styling with a small pop animation (disabled for reduced-motion). Teacher authoring settings still say "points" (e.g. "Points per item") and scoring logic/data keys are unchanged.
- Player card: tapping the avatar chip on a phone opens a card (avatar, name, current coins, Change avatar, sound switch, Close).
- Sound library (sound.js): synthesized tones (join, coin, correct, wrong, start, win, tick) via Web Audio, phones only, one mute switch remembered per phone. Wired so far: join chime and coin chime when "Your coins" goes up. The other tones exist but are not yet triggered.
- Not verified by tests: that sounds are audible (headless browser), the card's exact look on real phones.

## Added in the third branding pass (tests/e2e-gamify.cjs, executed on emulated phones)
- **Levels, badges, Trophy Room, victory/completion strip**: see `docs/GAMIFICATION.md` for rules, thresholds, badge conditions and limits.
- **Squad colours**: the guide names no team colours, so a restrained default is used from the existing palette: Squad 1 Lavender #B99AFF, 2 Challenge Blue #4E9BFF, 3 Success Green #38C98B, 4 Energy Orange #FF9955, 5 Soft White #F8F7FC, then repeats. Shown as a labelled chip ("Squad N") on the player card, never by colour alone. Gold stays reserved for coins/achievements and red for errors. Only appears when the engine put the learner in a pair/group.
- **Tagline** "MAKE EVERY LESSON A CHALLENGE." is shown on the phone join screen. Not placed elsewhere yet.
- **Logo animation**: the guide suggests a circular motion of the symbol on join / challenge start / coins / achievement. The logo itself is a flat image, so instead the avatar chip does a short pulse + tilt when coins, a level or a badge arrive (disabled with reduced-motion). The symbol's open end is NOT animated, and there is no animation on join or challenge start.
- **Countdown animations**: the engine's timers already pulse (gold, then violet flash in the last 5 seconds) and use the brand palette; nothing was added. No 3-2-1 start countdown (it would delay play and the guide gives no spec).
- **Sound**: unchanged architecture (`public/sound.js`). Join and coin sounds work; the win tone now also plays on a level-up, a badge, or a Victory strip. Still unconnected, with their intended events: `correct` (a graded-correct answer), `wrong` (a graded-wrong answer), `start` (challenge begins), `tick` (final seconds of a timer). They are not connected because the phone does not receive those moments as separate verified events yet. Audibility has not been checked on real devices.

## Student screens, images and pointer (fourth pass; tests/e2e-student-cursor.cjs, emulated phones)
- Student journey redesigned: see `docs/STUDENT_EXPERIENCE.md`. Phone background and controls now use the VOCCO palette everywhere (the join screen was still navy); more leftover blue-grey values remapped to the palette; student-facing "pts" labels now read "coins".
- Bug fixed: answer options on phones showed dark text on a dark card (a teacher-side style leaked in). They are now light cards with dark text.
- Images: 8 original illustrations for the sample activities (`public/img/`, brand colours) replace the built-in clipboard stand-in; failed pictures show a quiet note. No other missing assets were found; there are no photos or other activity illustrations in the project.
- Teacher pointer on student phones: `docs/REALTIME_INTERACTIONS.md`.
- Bug found and fixed: the phone page hides every body-level element by id-strength CSS, so toasts, result strips and the new pointer overlay were present but invisible on real phone pages (earlier tests only counted elements, so they passed). Rules now outrank the hiding rule and the tests check real visibility. The level/badge toasts and Victory strip from the previous pass were affected too.
- Fixed a race where a tap could be processed before the just-typed text; taps now carry the typed values.

## Not built yet (be honest)
- Real-device (iOS Safari / Android) verification of anything above.
- Animated logo symbol proper, 3-2-1 countdown, tagline on teacher screens, squad colours on the teacher side.
- Accounts: progress lives in the phone's localStorage per name; it does not follow a learner to another phone.
- Uploaded photos are not moderated; decide a policy before using with minors.

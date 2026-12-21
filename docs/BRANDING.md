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

## Not built yet (be honest)
- Levels, badges/Trophy Room, victory/reward screens (the guide gives no thresholds/rules), animated logo, squads/team colours, tagline placement, countdown animations.
- The player card shows coins only if the current activity shows a "Your coins" line; otherwise 0.
- Persistence beyond the phone and the running session: there are no accounts yet, so the avatar lives in the phone's storage and in the teacher's running session (not in a database).
- Uploaded photos are not moderated; they are visible to the teacher and to classmates in lists. Decide a policy before using with minors.
- Real-phone testing (iOS Safari, Android Chrome) has not been done; tests use emulated phones.

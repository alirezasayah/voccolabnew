# Sound controls (product decision 5)

Status: implemented in the prototype and verified with emulated Chromium on localhost only (`tests/e2e-sound.cjs`). Audio was checked through an instrumented AudioContext and CCSound's gain log. Nobody listened on speakers, and no real phone was used.

## Three separate settings
| Setting | Who edits | Where it lives | Affects |
|---|---|---|---|
| This device | the person using the device | that browser's localStorage (`cc_snd_dev` on a phone, `cc_snd_teacher` on the teacher computer) | that device only |
| Classroom (learner phones) | the teacher | teacher computer (`cc_snd_class`), sent to phones inside every frame | learner phones, as a limit only |
| Per-activity timer warnings | the teacher | the activity (`S.soundOn`, existing switch) | teacher computer beeps |

The classroom setting can only switch categories off, switch all class sounds off, or lower a volume ceiling. It is held in memory on the phone and never written into the learner's own stored settings. Effective phone volume is master x category volume (own settings), capped by the class ceiling. A learner can always go lower or mute; a teacher can always silence a category for the class. Teacher-computer settings never reach phones (tests T3, T4).

## Categories
Correct answer, Incorrect answer, Coins and rewards, Timer warnings, New round or activity, Achievement or unlock, Winner announcement, Classroom notifications. Each has an on/off switch and a volume on the device; the teacher dialog has an on/off switch for each, for the class.

## Where each sound plays today
- Correct / incorrect: on the learner's phone, when their own graded answer arrives. Reward (coins) follows after it.
- Achievement: badge or level-up. Winner: the "Victory" result strip (only where ranking is on and the learner is first). New round: when the phone receives a different activity. General: joining a class.
- Timer warnings: the existing 10 s / 5 s / 0 s beeps on the **teacher's computer** only. There is no timer sound on learner phones; the category exists in the phone panel but has no event yet.
- The teacher's "This computer" panel shows only Timer warnings because nothing else plays on that computer.

## Incorrect-answer sound
Two soft sine notes (330 Hz then 294 Hz, descending), at a lower volume than the correct chime. Test Z5 and A3 check the notes and relative volumes, not how it sounds.

## UI
Phone: Settings card shows master volume, Mute all, and each category (switch, volume, Test). A note appears when the teacher has restricted sounds. The player card now has "Sound settings" instead of the old single toggle. Teacher: live sidebar, "Sound settings" button beside the existing "Sound" timer switch.

## Compatibility
The old single mute (`cc_mute`) carries over as Mute all. `CCSound.play('coin'|'win'|...)` still works through a mapping. `CCSound.muted()/mute()` unchanged.

## Not verified / limits
- Real audio output on real phones; browser autoplay rules apply (sound starts after a first touch).
- "New round" sound is driven by an activity change in the frame and has no dedicated automated test.
- Winner and achievement sounds are not exercised by an automated test; Z1 to Z3 and the shared gain path are.
- The classroom setting is kept on the teacher's computer. If the teacher uses another computer, it starts from defaults.
- Changes reach phones on the next frame, normally within a second or two. Phones that are disconnected get the setting when they reconnect.

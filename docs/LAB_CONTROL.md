# Lab Control: information architecture (as built)

Implemented in `public/labcontrol.js` (loaded after the prototype; it replaces `ccRun`, `plControls` and `plProg` and adds the `sbTog` action). Scoring, engine state and all actions are the prototype's own (`closeQ`, `reveal`, `nextQ`, `plReopen`, `plAskEnd`, `plYes`, `plFb`, `soundTog`, ...); only the arrangement changed. Styles: end of `public/brand.css`. Stable test hooks: `data-lc="..."`.

## Why it changed
Class view and Activity settings overlapped: the question and live counts were in Class view, the question again plus Reveal / Next / Sound / End session plus the scores table were in Activity settings, and selecting a learner replaced the whole right sidebar with feedback buttons only.

## Tabs
| Tab | Content |
|---|---|
| **Class view** (main) | (1) **Question preview**: question number, type, coins, state (timer / open / submissions locked / answer revealed), question text, options with the correct one marked, correct answer. (2) **Live responses** directly below: "N of M answered", progress bar, one bar per option with learner count and %, and who we are still waiting for. Then the learner avatars (used to pick who gets feedback / coin adjustments). The old feed/progress mini-cards were removed from this view (Events button and Progress tab still exist). |
| **Answers** | unchanged |
| **Progress** | activity progress tiles + **Scores table**: rank, learner, this question (answered, correct / wrong) or progress in free mode, correct count, coins (this activity), session total (adds teacher +/- adjustments). A line summarises the current question. Class-mode quizzes with scoring off show no coin columns, as before. Non-quiz formats keep their status / progress table with a Coins column. |
| **Activity tools** | Only for non-quiz formats (interview turns, role-play, info gap reveal, survey results reveal, boards). **Quizzes no longer have this tab**: everything in it moved. The unconfirmed duplicate "End session" buttons were removed from these panels. |

## Right sidebar (always visible; no learner panel hides it)
- **Live question** (quiz): Close submissions, **Reveal answer**, **Next question** / Finish activity, Reopen submissions. Enabled by state exactly as before: Reveal only after close; Next only when not open. Non-quiz formats show a pointer to Activity tools.
- **Session**: Sound on/off, Pause/Resume, Skip activity (confirmation box), timer with +1 / -1 minute and reset, **End session** (confirmation box; Cancel keeps the session).
- **Sending to ...** chip (whole class, or the selected learner with a clear button), then collapsible **Positive feedback**, **Corrective feedback**, **Custom message**. Feedback never changes coins.
- **Class actions** (collapsed by default): Announce, Pairs (opens Class view, where pairs/groups are listed), Random.
- Next activity / Finish activity.
- With a learner selected, the message and read-only-view panels still replace the sidebar (unchanged).
Sections collapse via `PLD.sbc` (state only in the teacher page).

## Left column and header
Unchanged (join code, activity sequence). The activity header and tabs are the prototype's.

## Non-quiz formats
Class view shows an **Activity preview** card (title, system, format, completion count) and a **Live status** card (participants table or pairs/groups). The format-specific tools stay in Activity tools.

## Not changed / limitations
- Reveal for info gap and survey results stay in Activity tools (they are format tools, not quiz question controls).
- "Pairs" has no controls of its own; it shows the pairs table.
- Discuss & Decide and Describe & Guess have no activities yet, so the shared Lab Control was not exercised for them.
- Tested with emulated viewports at 1500x1000 only; narrow teacher windows (below 1100 px) stack the three columns as before and were not visually reviewed.

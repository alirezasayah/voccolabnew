# SOURCE_OF_TRUTH

## Authority order
1. Latest explicit owner decisions (this file's Decisions table, then the latest briefs by date).
2. Latest approved detailed manuals/briefs.
3. General specs (`Class_Contest.md`, Bolt instructions).
4. Earlier manuals.
5. Prototype behaviour (reference only; never overrides a written rule).

## Decisions
| ID | Decision | Basis | Effect |
|---|---|---|---|
| D-01 | Three top-level families: Answer & Check, Exchange & Interview, **Match & Build**. | Match & Build brief (Dec 16) is later than the two-family specs. Original text said "two families only". | Schema `activities.family` allows three values. If the owner reverses this, Match & Build must move under another family — see UNRESOLVED U-01. |
| D-02 | Whole-Class (Class Activity) is a mode of the Exchange & Interview *Interview* format, not a separate task type or category. | Whole-Class brief. | `mode='class'` in activity content. |
| D-03 | Class Contest is not an audio/video product. Only an optional external meeting link. A join code never signs anyone into the meeting. | Master spec §external meeting. | No media code in repo. |
| D-04 | Learners join by code with anonymous auth; they never get a profile row, so a code can never confer teacher rights. | Security brief. | `participants.user_id = auth.uid()`. |
| D-05 | Server is authoritative for timing, grading and scoring; answer keys live only in `session_keys`. | Bolt instructions §8. | RPC design. |
| D-06 | Internal A/B labels are never shown to users. | UX briefs. | UI rule. |
| D-07 | Visual identity: deep navy, coral buttons, yellow rewards, purple accents; Poppins/Vazirmatn. | Brand brief. | `app.css`. |

## Superseded
- "Exactly two families" statements in `Class_Contest.md` and the Bolt instructions → by D-01.
- Prototype localStorage persistence → by Supabase Postgres (target; not wired).

## Where each rule lives in code
Grading rules: `src/engine/grading.ts` ↔ `supabase/migrations/0003`. Permissions: `0002`. Session flow and scoring: `0004`. Seed content: `0006`.

## Decision D-08 (pending, see U-08)
The Dec 17 Control Center brief refers to five activity systems. It is later than D-01/D-02, but it does not define Discuss & Decide or Describe & Guess behaviour, so the structure is not changed until the owner answers U-08.

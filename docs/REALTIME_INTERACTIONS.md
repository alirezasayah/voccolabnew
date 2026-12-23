# Realtime interactions: shared teacher cursor

## Why the old cursor was wrong
The teacher's mirror (a box about 600 px wide, 17 px text), the simulated phones (318 px) and real phones (any size) each laid the same slide out in a different box, so the text reflowed. A point at "50% / 50% of the box" was a different piece of content on every screen. Normalising to the box was not enough because the boxes had different shapes and different layouts.

## The shared presentation canvas (implemented: `public/stage.js`, `build/make-index.cjs` patches 6 and 8, `public/brand.css`)
- Instruction slides and teacher-led modelling are drawn inside one fixed logical canvas of **360 x 720 CSS px (1:2)**: `<div class="ccfit"><div class="ccstage" data-ccstage>...</div></div>`.
- The teacher mirror, the simulated phones, the read-only learner view and every real phone render **the same markup at the same logical size**. Each screen only scales the canvas uniformly (`transform: translate() scale()`), centres it and letterboxes the rest. `CCStage.fit()` runs after every DOM change (MutationObserver), on `resize`, `orientationchange` and `visualViewport` resize.
- The teacher's mirror now uses the same footer hint as the learners' screen, so both show the same content.
- Consequence: layout never differs between screens, so a canvas point is the same content point everywhere.

## Pointer message
`{ k:'p', sid, surf:'phone', x, y, ins, cy, vis, click, seq }` (host to phones).
- `x`,`y`: 0..1 relative to the **canvas rectangle** (`getBoundingClientRect()` of `[data-ccstage]`, which already contains scale and letterbox offset). Outside the canvas (letterbox) the pointer is **hidden** (`vis:false`), not clamped.
- Scrolling: lesson content scrolls inside the canvas (`.pscroll`). When the teacher points inside the scroller, `ins:1` and `cy` = the point's position in the scroller's content in logical px (`(clientY - scrollerTop)/scale + scrollTop`). Each learner draws the pointer at `scrollerTop + cy - ownScrollTop`, and **hides it if that is outside the visible scroller**. Header and footer use `x,y` only.
- The learner redraws on frame, `resize`, `orientationchange`, any `scroll` and when overlays open or close.
- A bug in the prototype's throttle was fixed: a queued older mouse event could overwrite a newer one, so the cursor could finish a few pixels off. A direct update now discards the queue.
- Board (`surf:'board'`): mind-map canvases use the same aspect ratio (4:3) on every screen and node text scales with the canvas width (CSS container units), so normalised points agree. **List-type and word-cloud boards are not exact** (list heights depend on text; cloud nodes carry inline pixel font sizes). Not tested.

## Rules
- Source: only the teacher page; throttled to one message per 70 ms with a trailing update.
- Authorisation: the relay (`server.js`) accepts `role:'host'` only with the session token and stamps `from:'host'`; phones accept pointer messages only with `from:'host'`. Tested: a forged student message does not move the pointer, a forged host message is rejected (HTTP 403).
- Isolation: the relay channel is the class code.
- Staleness: out-of-order messages are dropped (`seq`); the pointer disappears after 4 s without updates and when the teacher disconnects; hidden on the learner's profile/trophy/avatar screens.

## Verified (automated, emulated viewports; `tests/e2e-live-classroom.cjs`)
Teacher desktop 1600x900 (and resized to 1200x700); phones 390x780 portrait (also rotated to 844x390), tablet 768x1000 (resized to 600x900), narrow 520x420, landscape 780x360. Centre, four corners, four edges and an interior point: pointer within 2.5 px of the matching canvas position on every phone. Also: pointing at specific text on the teacher canvas lands on the same text on every phone; learner scrolled while teacher not, teacher scrolled while learner not; hidden when the text is scrolled out of the learner's view; letterbox hides it; disappears after 4 s; students cannot move it.

## Limits
- Landscape phones show the 1:2 canvas small (letterboxed) so the position stays exact; portrait is recommended for slides.
- Not tested on physical devices or real networks (latency, iOS Safari rubber-band scrolling, browser zoom).
- Production (ArvanCloud WebSocket) must relay a `teacher:pointer` event with the same fields, authenticate the teacher socket and stamp the sender role server-side.
- The optional Supabase transport does not carry the pointer (abandoned).

# Realtime interactions: shared teacher pointer

## What it does
The teacher's pointer over (1) instruction/model slides and (2) the interactive board is shown to every student phone in that class as a purple pointer labelled "Teacher". It is a separate overlay (`.ccptr`), never part of the lesson content, ignores touches and is hidden on private screens (profile card, Trophy Room, avatar picker, idle screen).

## Event (`k:'p'`, host to phones)
`{ k:'p', sid, surf, x, y, vis, click, seq }` where `sid` = session run id, `surf` = `'phone'` (instruction/model slide: the whole phone frame) or `'board'` (the board canvas `[data-bcv]`), `x`/`y` normalized 0..1 inside the surface, `vis` visibility, `click` timestamp of the last teacher click (pulse), `seq` increasing counter. Pixel coordinates are never sent; each phone multiplies by its own surface rectangle (tested on 360x640, 390x780, 768x1000 and landscape 780x360).

## Rules
- Source: only the teacher page. It reads the prototype's existing pointer state for slides and, for boards, the teacher's board canvas.
- Throttle: at most one message per 70 ms (about 14/s) with a trailing update, so the final position is always sent.
- Authorisation: the relay (`server.js`) accepts `role:'host'` only with the session's secret token and stamps `from:'host'`; phones accept pointer messages only with `from:'host'`. Student messages are stamped with their own id and ignored. Tested: a forged student message does not move the pointer; a host message without the token is rejected (HTTP 403).
- Isolation: the relay channel is the class code, so another class never receives it (tested).
- Staleness: phones drop out-of-order messages (`seq`), clear the pointer after 4 s without updates, and on host disconnect. The pointer is hidden when the stage is no longer a slide/board.
- No interference: it is a separate message type; activity events and answer submissions are untouched.

## Transport status
- Implemented and tested: HTTP relay (SSE + POST) in `server.js`, classic and hosted mode.
- **Not working:** the optional Supabase Realtime transport (messages carry no trusted sender, so phones ignore pointer messages). Supabase has been abandoned in favour of ArvanCloud.
- Production (ArvanCloud WebSocket/Socket.IO) must: authenticate the teacher socket, stamp sender role server-side, scope broadcast by session, rate-limit, and relay `teacher:pointer` (this event, renamed) unchanged.

## Limits
Board alignment is proportional inside the canvas; boards that are laid out differently on teacher and phone (list vs. wide) may place the pointer approximately, not exactly. Real-device and real-network latency were not tested.

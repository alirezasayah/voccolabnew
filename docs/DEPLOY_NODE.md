> **Routes changed (integration branch).** The classroom prototype this document describes is now served at `/prototype/` (teacher) and `/prototype/?join` (students). `/` is the production application. See docs/INTEGRATION_STATUS.md.

# Deploy on your own server (recommended)

Requirements: Node 18+ (22 tested), nothing else. No `npm install` needed to run.

```
node server.js                       # PORT=8080 by default
PORT=3000 CC_MAX_LEARNERS=40 CC_TEACHER_KEY=choose-a-secret node server.js
```
| Variable | Meaning |
|---|---|
| PORT, HOST | listen address (default 8080, 0.0.0.0) |
| CC_MAX_LEARNERS | class size cap, default 30 (the prototype used 12) |
| CC_TEACHER_KEY | optional. If set, a teacher must enter it before a class can be opened. Phones never need it. It does not hide the page itself |
| CC_MAX_PHONES | relay cap per class, default 120 |

**School LAN, no internet:** run `node server.js` on the teacher laptop, find its IP (e.g. `192.168.1.20`), students open `http://192.168.1.20:8080/?join`. Plain http works (the relay delivers each message only to its owner). Fonts fall back to system fonts when offline.
**Public server:** put it behind HTTPS (Caddy, nginx, Cloudflare). For nginx keep SSE unbuffered: `proxy_buffering off; proxy_read_timeout 1h;` (the server also sends `X-Accel-Buffering: no`). Any host that runs Node and allows long-lived HTTP responses works (VPS, Render, Railway, Fly.io). Hosts that only run short serverless functions do not.
Health check: `/healthz`. The relay stores nothing and keeps channel state in memory only; restarting it ends running classes.

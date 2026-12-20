# Hosted-teacher mode (Option B2): the server runs the class

`CC_HOSTED=1 CC_TEACHERS="mina:her-secret-key,omid:another-key" node server.js`

* Teachers sign in at `https://YOUR-SERVER/t/` with name + key. They see and control the real prototype through a streamed screen (mouse, keyboard, scrolling, Persian/IME typing via paste-in text).
* The prototype itself runs in a headless Chromium **on the server**, one per teacher. Grading, answer keys, scores and the session state live there.
* Closing or reloading the teacher tab, or the laptop going to sleep, does **not** end the class. Sign in again from any computer and you are back in the same session.
* Students open `https://YOUR-SERVER/?join` and type the code, as before. Host connections from outside the server are refused, so a student cannot register as the host or send host messages.
* Each teacher's library and results are saved in `CC_DATA_DIR/teachers/<name>/` on the server (Chromium profile). Back this folder up.

## Requirements
* A host that can run a long-lived Node process **and Chromium**: a VPS or Docker host (a `Dockerfile` is included, volume `/data`). Allow ~300-500 MB RAM per teacher that has an open class. Serve over HTTPS and make sure the proxy does not buffer SSE (see DEPLOY_NODE.md).
* `npm install` then `npx playwright install --with-deps chromium` (the Docker image already has it).
* Env: `CC_TEACHERS` (required), `CC_PUBLIC_URL` (the address shown to students), `CC_DATA_DIR`, `CC_IDLE_MIN` (close an idle, class-less browser after N minutes, default 360), `CC_MAX_LEARNERS`, `CC_MAX_PHONES`.
* Never set `CC_HOSTED_TEST=1` in production (test hook).

## Honest limits of this mode
* Teacher keys are a shared-secret list in an environment variable, not full accounts with password reset. Login attempts are throttled.
* The teacher sees a video-like stream (JPEG frames): slightly less sharp than a normal page, a little latency, no file pickers/downloads/clipboard copy-out. Use classic mode (`node server.js` without CC_HOSTED) if you need those.
* If the server process restarts, live classes end (libraries/results are kept).
* Not tested: real phones, a real VPS/Docker deployment, many simultaneous teachers, slow teacher connections.

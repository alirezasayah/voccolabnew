// One command for development: the Node server (API, WebSocket, prototype relay) on :3000 and the Vite dev server on :5173 (proxies /api and /ws to :3000).
// Usage: npm run dev:full      (needs `npm install` first). Stops both on Ctrl+C.
const { spawn } = require('child_process');
const run = (cmd, args, env) => spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env }, shell: process.platform === 'win32' });
const api = run('node', ['server.js'], { PORT: process.env.API_PORT || '3000' });
const web = run('npx', ['vite'], { VITE_API_PROXY: 'http://127.0.0.1:' + (process.env.API_PORT || '3000') });
const stop = () => { api.kill(); web.kill(); }; process.on('SIGINT', stop); process.on('SIGTERM', stop);
api.on('exit', c => { console.log('server.js exited', c); web.kill(); }); web.on('exit', () => api.kill());

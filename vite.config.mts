import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

/* Development only: serve the classroom prototype's static files at /prototype/ so the route exists under `npm run dev`.
   The prototype's live relay and the API are served by `node server.js`; run it too (npm start) and /api is proxied to it below. */
function prototypeStatic(): Plugin {
  const root = path.resolve(__dirname, 'public');
  const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  return { name: 'prototype-static', configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const u = new URL(req.url || '/', 'http://x');
      if (u.pathname === '/prototype') { res.statusCode = 301; res.setHeader('Location', '/prototype/' + u.search); return res.end(); }
      if (!u.pathname.startsWith('/prototype/')) return next();
      let rel = decodeURIComponent(u.pathname.slice('/prototype'.length)); if (rel === '/') rel = '/index.html';
      const f = path.normalize(path.join(root, rel));
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.statusCode = 404; return res.end('not found'); }
      res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
    });
  } };
}

const BUILD = (() => { try { return JSON.parse(fs.readFileSync(path.resolve(__dirname, 'build-info.json'), 'utf8')).build as string; } catch { return 'unknown'; } })();

export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [react(), prototypeStatic()],
  publicDir: false,   /* the repo's public/ folder belongs to the prototype and must not be copied into the production build */
  server: { host: true, port: 5173, proxy: { '/api': process.env.VITE_API_PROXY || 'http://127.0.0.1:3000', '/ws': { target: process.env.VITE_API_PROXY || 'http://127.0.0.1:3000', ws: true } } },
});

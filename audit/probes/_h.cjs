// Audit probe harness (diagnostic only; NOT part of tests/run-all.sh). Drives the real built app (public/index.html) in Chromium.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
exports.boot = async (port) => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '../..'), env: { ...process.env, PORT: port }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 900));
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + port + '/'); await page.waitForFunction(() => typeof mkSession == 'function');
  return { page, ctx, browser, errs, close: async () => { await browser.close(); srv.kill(); } };
};
exports.rep = (id, sev, verdict, detail) => console.log(JSON.stringify({ id, sev, verdict, detail }));

// Generates src/planner/registry/capabilities.generated.json from the ACTUAL prototype code + SQL.
// usage: NODE_PATH=/opt/npm-tools/node_modules node scripts/gen_registry.js [--check]
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const protoPath = path.join(root, 'reference/prototype/class-contest.html');
const outPath = path.join(root, 'src/planner/registry/capabilities.generated.json');
const ann = JSON.parse(fs.readFileSync(path.join(root, 'src/planner/registry/annotations.json'), 'utf8'));
const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0004_rpc_functions.sql'), 'utf8');
const MODE = { solo: 'individual', pair: 'pairwork', group: 'small_groups', class: 'whole_class' };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const html = fs.readFileSync(protoPath, 'utf8');
  await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>' + html + '</body></html>');
  const X = await p.evaluate(() => ({ EXF, MBF, SOON, CM, PM_SUP, PM_DEF, TY, MODES, BT, CAPS, PM }));
  await b.close();
  // server launchable formats parsed from the SQL function body (not hand-copied)
  const m = sql.match(/cc_launchable\([^)]*\)[\s\S]*?\$\$([\s\S]*?)\$\$/);
  const launch = new Set();
  for (const mm of m[1].matchAll(/family = '(\w+)' and format (?:= '(\w+)'|in \(([^)]*)\))/g)) {
    (mm[2] ? [mm[2]] : mm[3].split(',').map(s => s.trim().replace(/'/g, ''))).forEach(f => launch.add(mm[1] + '.' + f));
  }
  const fmts = [{ id: 'answer_check.quiz', family: 'answer_check', fmt: 'quiz', pmkey: 'ac', label: 'Quiz', desc: 'Multiple choice, multiple select, true/false, short answer, sentence completion with an answer key.' }];
  for (const [k, [l, d]] of Object.entries(X.EXF).filter(([k]) => !X.MBF[k])) fmts.push({ id: 'exchange_interview.' + k, family: 'exchange_interview', fmt: k, pmkey: k, label: l, desc: d });
  for (const [k, [l, d]] of Object.entries(X.MBF)) fmts.push({ id: 'match_build.' + k, family: 'match_build', fmt: k, pmkey: k, label: l, desc: d });
  const errors = [];
  const caps = [];
  for (const f of fmts) {
    const a = ann[f.id]; if (!a) { errors.push('code format without annotation: ' + f.id); continue; }
    const modes = X.PM_SUP[f.pmkey] || ['solo'];
    const variants = modes.map(m => {
      const o = Object.assign({}, a.common, (a.perMode || {})[m] || {});
      return { mode: MODE[m], prototypeMode: m, default: X.PM_DEF[f.pmkey] === m, cooperation: o.cooperation, interaction: o.interaction, workspace: o.workspace, teacher: o.teacher, student_selection: o.student_selection };
    });
    const cm = X.CM[f.fmt === 'quiz' ? 'ac' : f.pmkey] || null;
    const server = launch.has(f.id);
    caps.push({
      id: f.id, family: f.family, format: f.fmt, name: f.label, description: f.desc, purpose: a.purpose,
      status: server ? 'available' : 'partially_available',
      runtimes: { prototype: 'available', server: server ? 'available' : 'unavailable' },
      verification: { prototype: 'reference/prototype regression suites (t3-t25)', server: server ? 'supabase/tests/10-12 + migration 0004 cc_launchable' : null },
      participation_modes: modes.map(m => MODE[m]), variants,
      answer_key: a.common.answer_key, hidden_information: a.common.hidden_information, content_types: a.common.content,
      shared_settings_supported: cm,
      settings: f.id === 'answer_check.quiz' ? { scoring_mode: Object.keys(X.MODES), question_types: Object.keys(X.TY) } : f.fmt === 'board' ? { board_type: Object.keys(X.BT) } : {},
      limitations: server ? [] : ['Runs in the prototype only; server launch raises format_not_available_yet (migration 0004).'],
      configContract: 'quiz' === f.fmt ? 'ac_quiz' : f.fmt
    });
  }
  for (const [k, a] of Object.entries(ann)) {
    if (k.startsWith('_')) continue;
    if (a.declaredOnly) {
      caps.push({ id: k, family: a.family, name: k, description: a.purpose, status: a.status, runtimes: { prototype: a.status === 'available' ? 'available' : 'unavailable', server: 'unavailable' }, participation_modes: [], variants: [], limitations: ['Not an executable interactive engine.'], declaredOnly: true, verification: a.verifiedBy ? { prototype: a.verifiedBy } : {} });
    } else if (!fmts.find(f => f.id === k)) errors.push('annotation without code format: ' + k);
  }
  // planned formats are read from the prototype's own SOON list, not hand-copied
  for (const [l, d] of X.SOON) caps.push({ id: 'discuss_decide.' + l.toLowerCase().replace(/[^a-z]+/g, '_'), family: 'discuss_decide', name: l, description: d, status: 'planned', runtimes: { prototype: 'unavailable', server: 'unavailable' }, participation_modes: [], variants: [], limitations: ['Shown as "Coming soon" in the prototype; no engine.'] });
  if (errors.length) { console.error(errors.join('\n')); process.exit(2); }
  const body = { capabilities: caps, sharedCapabilityLabels: Object.fromEntries(Object.entries(X.CAPS).map(([k, v]) => [k, v[0]])) };
  const hash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 10);
  const out = JSON.stringify({ registryVersion: '1.0.0+' + hash, source: { prototype: 'reference/prototype/class-contest.html', sql: 'supabase/migrations/0004_rpc_functions.sql#cc_launchable' }, ...body }, null, 1) + '\n';
  if (process.argv.includes('--check')) { const cur = fs.readFileSync(outPath, 'utf8'); if (cur !== out) { console.error('REGISTRY OUT OF SYNC with code. Run: node scripts/gen_registry.js'); process.exit(1); } console.log('registry in sync', '1.0.0+' + hash); return; }
  fs.writeFileSync(outPath, out); console.log('wrote', outPath, caps.length, 'capabilities, version 1.0.0+' + hash);
})();

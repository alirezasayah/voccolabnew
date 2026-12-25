import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry, validateRegistry, usableOn, registerCapability } from '../../src/planner/registry';
import { validateConfig } from '../../src/planner/contracts';
const reg = loadRegistry();
test('registry loads and validates', () => { assert.deepEqual(validateRegistry(reg), []); assert.match(reg.registryVersion, /^1\.0\.0\+/); });
test('server availability equals cc_launchable in SQL (not hand-copied)', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/0004_rpc_functions.sql', import.meta.url), 'utf8');
  for (const c of reg.capabilities.filter(c => c.format)) {
    const fam = c.family, f = c.format!;
    const inSql = (fam === 'answer_check' && f === 'quiz') || (fam === 'exchange_interview' && ['interview', 'questionnaire', 'fsw', 'board'].includes(f));
    assert.equal(c.runtimes.server === 'available', inSql, c.id);
  }
  assert.match(sql, /cc_launchable/);
});
test('planned and prototype-only capabilities are never usable on the server runtime', () => {
  for (const c of reg.capabilities.filter(c => c.status === 'planned')) { assert.equal(usableOn(c, 'prototype'), false, c.id); assert.equal(usableOn(c, 'server'), false); }
  const mp = reg.capabilities.find(c => c.id === 'match_build.mpairs')!; assert.equal(usableOn(mp, 'server'), false); assert.equal(usableOn(mp, 'prototype'), true);
  const q = reg.capabilities.find(c => c.id === 'answer_check.quiz')!; assert.equal(usableOn(q, 'server'), true);
});
test('describe_guess and discuss_decide have no executable capability', () => {
  assert.ok(reg.capabilities.some(c => c.family === 'discuss_decide' && c.status === 'planned'));
  assert.ok(reg.capabilities.filter(c => c.family === 'describe_guess').every(c => c.status === 'planned'));
});
test('registering a capability bumps the version and cannot be "available" without server runtime + verification', () => {
  const cap: any = { id: 'x.new_engine', family: 'x', name: 'New', description: 'd', status: 'available', runtimes: { prototype: 'available', server: 'unavailable' }, participation_modes: [], variants: [], limitations: [], configContract: 'interview' };
  assert.throws(() => registerCapability(reg, cap), /rejected/);
  const ok = registerCapability(reg, { ...cap, status: 'partially_available' });
  assert.notEqual(ok.registryVersion, reg.registryVersion); assert.match(ok.registryVersion, /^1\.1\.0\+/);
  assert.ok(ok.capabilities.some(c => c.id === 'x.new_engine'));
});
test('config contracts accept every real prototype fixture activity', () => {
  const lib = JSON.parse(readFileSync(new URL('../fixture_prototype_library.json', import.meta.url), 'utf8'));
  const acts = Array.isArray(lib) ? lib : lib.activities;
  for (const a of acts) {
    const contract = a.fam === 'ac' ? 'ac_quiz' : a.fmt;
    assert.deepEqual(validateConfig(contract, a), [], `${a.fmt} "${a.title}"`);
  }
});
test('contracts reject broken configs', () => {
  assert.ok(validateConfig('ac_quiz', { title: 't', mode: 'solo', set: {}, c: { qs: [{ id: 'q', type: 'mc', text: 'x', pts: 1, opts: [{ id: 'a', t: 'a' }, { id: 'b', t: 'b' }], correct: ['zzz'] }] } }).length > 0);
  assert.ok(validateConfig('infogap', { title: 't', mode: 'pair', c: { task: 'x', fields: [{ id: '1', label: 'a', value: 'b', owner: 'A' }, { id: '2', label: 'a', value: 'b', owner: 'A' }] } }).some(m => /both partners/.test(m)));
});
test('generated registry is in sync with the prototype and SQL (gen_registry.cjs --check)', async () => {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync('node', ['scripts/gen_registry.cjs', '--check'], { cwd: new URL('../../', import.meta.url).pathname, encoding: 'utf8', env: { ...process.env, NODE_PATH: process.env.NODE_PATH || '/opt/npm-tools/node_modules' }, timeout: 120000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

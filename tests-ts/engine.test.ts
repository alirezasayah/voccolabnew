import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planGroups, pickPool, pickRandom, afterPick, importLibrary } from '../src/engine';

const ids = (n: number) => Array.from({ length: n }, (_, i) => 'p' + (i + 1));
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

test('pairs: even count makes pairs', () => assert.deepEqual(planGroups(ids(4), { mode: 'pair', pm: { pair: {} } }), [['p1', 'p2'], ['p3', 'p4']]));
test('pairs: odd count folds the last learner into a trio', () => assert.deepEqual(planGroups(ids(5), { mode: 'pair', pm: { pair: {} } }), [['p1', 'p2'], ['p3', 'p4', 'p5']]));
test('pairs: single learner is a group of one', () => assert.deepEqual(planGroups(ids(1), { mode: 'pair', pm: { pair: {} } }), [['p1']]));
test('groups by size', () => assert.deepEqual(planGroups(ids(7), { mode: 'group', pm: { group: { by: 'size', size: 3 } } }).map(g => g.length), [3, 4]));
test('groups by count', () => assert.deepEqual(planGroups(ids(7), { mode: 'group', pm: { group: { by: 'count', count: 3 } } }).map(g => g.length), [3, 2, 2]));
test('manual assignment places unassigned learners into open groups', () => {
  const g = planGroups(ids(5), { mode: 'group', pm: { group: { assign: 'manual', size: 3 } } }, { p1: 1, p2: 1, p3: 2 });
  assert.deepEqual(g, [['p1', 'p2', 'p4'], ['p3', 'p5']]);
});
test('solo and class modes make no groups', () => { assert.deepEqual(planGroups(ids(3), { mode: 'solo', pm: {} }), []); assert.deepEqual(planGroups(ids(3), { mode: 'class', pm: {} }), []); });
test('random grouping keeps everyone exactly once', () => {
  const g = planGroups(ids(9), { mode: 'group', pm: { group: { random: true, size: 3 } } }).flat().sort();
  assert.deepEqual(g, ids(9).sort());
});

const base = (o: Partial<Parameters<typeof pickPool>[0]> = {}) => ({ learners: ids(4).map(id => ({ id })), history: [], current: null, participations: {}, answeredThisQuestion: [], skippedThisQuestion: [], round: false, multiAnswer: true, requireAll: false, ...o });
test('picker excludes absent learners', () => assert.deepEqual(pickPool(base({ learners: [{ id: 'a' }, { id: 'b', away: true }] })), ['a']));
test('picker avoids repeats while others are waiting', () => assert.deepEqual(pickPool(base({ history: ['p1', 'p2'] })), ['p3', 'p4']));
test('picker restarts the cycle when everyone has been picked', () => assert.equal(pickPool(base({ history: ids(4) })).length, 4));
test('picker never repeats the current learner back to back', () => assert.ok(!pickPool(base({ current: 'p1', history: ids(4) })).includes('p1')));
test('everyone-must-speak prefers learners who have not spoken', () => assert.deepEqual(pickPool(base({ requireAll: true, participations: { p1: 2, p2: 1 } })), ['p3', 'p4']));
test('single-answer rule empties the pool after an answer', () => assert.deepEqual(pickPool(base({ multiAnswer: false, answeredThisQuestion: ['p1'] })), []));
test('question round asks each learner once', () => assert.deepEqual(pickPool(base({ round: true, answeredThisQuestion: ['p1', 'p2'] })), ['p3', 'p4']));
test('skipped learners are not offered again for this question', () => assert.ok(!pickPool(base({ skippedThisQuestion: ['p2'] })).includes('p2')));
test('pickRandom is deterministic with a seeded rng and returns null for an empty pool', () => {
  assert.equal(pickRandom(base(), seq([0.99])), 'p4'); assert.equal(pickRandom(base({ learners: [] })), null);
});
test('full cycle: four picks cover four distinct learners', () => {
  let h: string[] = [], cur: string | null = null; const seen: string[] = [];
  for (let i = 0; i < 4; i++) { const p = pickRandom(base({ history: h, current: cur }), seq([0, 0.5, 0.9]))!; seen.push(p); h = afterPick(h, p, base().learners); cur = p; }
  assert.equal(new Set(seen).size, 4);
});

test('imports the prototype library fixture', () => {
  const lib = JSON.parse(readFileSync(new URL('./fixture_prototype_library.json', import.meta.url), 'utf8'));
  const r = importLibrary(lib);
  assert.deepEqual(r.errors, []);
  assert.equal(r.rows.length, lib.activities.length);
  assert.ok(r.rows.every(x => !('id' in x.content) && !('ex' in x.content)));
  assert.equal(r.rows.filter(x => x.family === 'answer_check').length, 1);
});
test('import rejects non-library files and unknown formats', () => {
  assert.ok(importLibrary({}).errors.length > 0);
  assert.ok(importLibrary({ format: 'class-contest-library', version: 1, activities: [{ fam: 'ac', fmt: 'nope', title: 'x' }] }).errors[0].includes('unknown format'));
});

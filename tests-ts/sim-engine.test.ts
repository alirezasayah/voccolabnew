import { PRESETS, DEFAULTS, makeStudents, decide, craftAnswer, mulberry32, simName, type SimSettings } from '../src/sim/engine';
import { gradeAnswer } from '../src/engine/grading';
import type { Question } from '../src/engine/types';
let pass = 0, fail = 0; const ok = (n: string, c: boolean, extra = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? '  ' + extra : '')); };
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
// 1. class presets hit their target accuracy in simulated answers (many students x many questions)
for (const [k, p] of Object.entries(PRESETS)) {
  const s: SimSettings = { ...DEFAULTS, count: 200, preset: k as any, participation: 1 };
  const st = makeStudents(s), r = mulberry32(7); let hit = 0, n = 0;
  for (const x of st) for (let q = 0; q < 30; q++) { const d = decide(x, s, r, 0); hit += d.correct ? 1 : 0; n++; }
  ok(`${p.label}: simulated accuracy near ${p.accuracy * 100}%`, Math.abs(hit / n - p.accuracy) < 0.04, `got ${(100 * hit / n).toFixed(1)}%`);
}
// 2. individual differences
const s10: SimSettings = { ...DEFAULTS, count: 10 }; const st = makeStudents(s10);
ok('students are individuals (different ability)', sd(st.map(x => x.ability)) > 0.05);
ok('stronger students answer faster on average', (() => { const sorted = [...st].sort((a, b) => b.ability - a.ability); return mean(sorted.slice(0, 3).map(x => x.speedFactor)) < mean(sorted.slice(-3).map(x => x.speedFactor)); })());
ok('same seed gives the same class', JSON.stringify(makeStudents(s10)) === JSON.stringify(makeStudents(s10)));
ok('different seed gives a different class', JSON.stringify(makeStudents({ ...s10, seed: 2 })) !== JSON.stringify(makeStudents(s10)));
ok('more variation spreads ability more', sd(makeStudents({ ...s10, count: 100, variation: 1 }).map(x => x.ability)) > 2 * sd(makeStudents({ ...s10, count: 100, variation: 0 }).map(x => x.ability)));
ok('names are unique and marked as simulated', new Set(Array.from({ length: 40 }, (_, i) => simName(i))).size === 40 && simName(0).startsWith('Sim '));
ok('names fit the 20-character limit', Array.from({ length: 60 }, (_, i) => simName(i)).every(n => n.length <= 20));
// 3. response timing and participation
const r = mulberry32(3); const delays = st.map(x => decide(x, s10, r, 0).delaySec);
ok('students respond at different times', new Set(delays.map(d => d.toFixed(2))).size === delays.length && sd(delays) > 0.5);
ok('participation 1 means nobody skips without a timer', (() => { const rr = mulberry32(4); return makeStudents({ ...s10, participation: 1, count: 50 }).every(x => !decide(x, { ...s10, participation: 1 }, rr, 0).skip); })());
ok('low participation makes some students skip', (() => { const s = { ...s10, participation: 0.4, count: 100 }; const rr = mulberry32(5); const sk = makeStudents(s).filter(x => decide(x, s, rr, 0).skip).length; return sk > 30 && sk < 80; })());
ok('a student slower than the timer does not answer in time', (() => { const slow = { ...s10, meanSeconds: 60 }; const rr = mulberry32(6); const d = decide({ ...st[0], participation: 1 }, slow, rr, 10); return d.skip && d.reason === 'too_slow'; })());
// 4. crafted answers are really right / wrong according to the real grading code
const qs: Question[] = [
  { id: 'a', type: 'mc', text: '', pts: 10, opts: [{ id: 'o1', t: 'x' }, { id: 'o2', t: 'y' }, { id: 'o3', t: 'z' }], correct: ['o2'] },
  { id: 'b', type: 'ms', text: '', pts: 10, opts: [{ id: 'o1', t: 'x' }, { id: 'o2', t: 'y' }, { id: 'o3', t: 'z' }], correct: ['o1', 'o3'] },
  { id: 'b2', type: 'ms', text: '', pts: 10, opts: [{ id: 'o1', t: 'x' }, { id: 'o2', t: 'y' }, { id: 'o3', t: 'z' }], correct: ['o1'] },
  { id: 'c', type: 'tf', text: '', pts: 10, tf: false },
  { id: 'd', type: 'sa', text: '', pts: 10, accepted: ['Paris', 'the city of Paris'] },
  { id: 'd2', type: 'sa', text: '', pts: 10, accepted: ['7'] },
  { id: 'e', type: 'sc', text: '', pts: 10, blanks: [{ id: 'b1', acc: 'went|gone' }, { id: 'b2', acc: 'to' }] },
];
const rr = mulberry32(11); let good = 0, bad = 0, total = 0;
for (const q of qs) for (let i = 0; i < 40; i++) {
  const c = i % 2 === 0, a = craftAnswer(q, c, rr), g = gradeAnswer(q, a).ok; total++;
  if (g === c) good++; else { bad++; console.log('  mismatch', q.id, JSON.stringify(a), 'wanted', c); }
}
ok(`crafted answers grade as intended for all 5 question types (${good}/${total})`, bad === 0);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

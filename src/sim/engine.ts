// Classroom simulation engine: pure logic, no network. It decides WHO answers, WHETHER they answer, HOW LONG they take and
// WHAT they submit. Grading and scoring are never done here: submissions go through the real submit_answer function.
import type { AnswerValue, Question } from '../engine/types';

export type Preset = 'strong' | 'average' | 'weak' | 'struggling' | 'custom';
export const PRESETS: Record<Exclude<Preset, 'custom'>, { label: string; accuracy: number }> = {
  strong: { label: 'Strong class', accuracy: 0.85 }, average: { label: 'Average class', accuracy: 0.70 },
  weak: { label: 'Weak class', accuracy: 0.50 }, struggling: { label: 'Struggling class', accuracy: 0.30 },
};
export interface SimSettings {
  count: number; preset: Preset; accuracy: number;      // target class-level accuracy (0..1), used when preset is custom
  meanSeconds: number;                                  // average response time of an average student
  participation: number;                                // 0..1 chance a student engages with a question
  variation: number;                                    // 0..1 spread of ability between students
  randomness: number;                                   // 0..1 how much a student's form varies question to question
  seed: number;
}
export const DEFAULTS: SimSettings = { count: 10, preset: 'average', accuracy: 0.70, meanSeconds: 8, participation: 0.95, variation: 0.5, randomness: 0.4, seed: 1 };
export const targetAccuracy = (s: SimSettings) => s.preset === 'custom' ? s.accuracy : PRESETS[s.preset].accuracy;

export interface Rng { next(): number }
export function mulberry32(seed: number): Rng { let a = seed >>> 0; return { next() { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }; }
const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export interface Student { index: number; name: string; ability: number; speedFactor: number; participation: number; consistency: number }
const NAMES = ['Ava', 'Liam', 'Noor', 'Omar', 'Mina', 'Sara', 'Ali', 'Zoe', 'Ken', 'Lea', 'Ravi', 'Mei', 'Tom', 'Eva', 'Ben', 'Ida', 'Raz', 'Lin', 'Max', 'Uma', 'Joe', 'Amy', 'Sam', 'Nia', 'Kai', 'Roy', 'Dia', 'Hal', 'Tia', 'Leo'];
export const simName = (i: number) => 'Sim ' + NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (Math.floor(i / NAMES.length) + 1) : '');

/** Individual profiles whose MEAN ability matches the class target (so a "70% class" really averages about 70%), with real spread between students. */
export function makeStudents(s: SimSettings): Student[] {
  const r = mulberry32(s.seed), target = clamp(targetAccuracy(s), 0.02, 0.98), spread = 0.04 + 0.22 * clamp(s.variation, 0, 1);
  let ab = Array.from({ length: s.count }, () => target + gauss(r) * spread);
  for (let pass = 0; pass < 6; pass++) { ab = ab.map(a => clamp(a, 0.03, 0.98)); const m = ab.reduce((x, y) => x + y, 0) / ab.length; ab = ab.map(a => a + (target - m)); }
  ab = ab.map(a => clamp(a, 0.03, 0.98));
  return ab.map((ability, index) => ({
    index, name: simName(index), ability,
    speedFactor: clamp(1.6 - 1.2 * ability, 0.4, 1.5) * (0.8 + 0.4 * r.next()),
    participation: s.participation >= 1 ? 1 : clamp(s.participation * (0.85 + 0.3 * r.next()), 0, 1),
    consistency: 0.3 + 0.7 * r.next(),
  }));
}

export interface Decision { skip: boolean; reason?: 'inactive' | 'too_slow'; correct: boolean; delaySec: number }
/** One student's reaction to one question. timerSec 0 = no time limit. */
export function decide(st: Student, s: SimSettings, r: Rng, timerSec: number): Decision {
  const delaySec = Math.max(0.5, s.meanSeconds * st.speedFactor * (0.6 + 0.8 * r.next()));
  const pCorrect = clamp(st.ability + gauss(r) * (1 - st.consistency) * 0.25 * (0.4 + s.randomness), 0.02, 0.98);
  const correct = r.next() < pCorrect;
  if (r.next() >= st.participation) return { skip: true, reason: 'inactive', correct, delaySec };
  if (timerSec > 0 && delaySec >= timerSec) return { skip: true, reason: 'too_slow', correct, delaySec };
  return { skip: false, correct, delaySec };
}

const pick = <T,>(xs: T[], r: Rng): T => xs[Math.floor(r.next() * xs.length)];
/** Builds an answer of the intended quality. The virtual student is given the key only to hit its target accuracy; the real grader decides if it was right. */
export function craftAnswer(q: Question, correct: boolean, r: Rng): AnswerValue {
  const opts = (q.opts ?? []).filter(o => o.t.trim()).map(o => o.id), ok = (q.correct ?? []).filter(id => opts.includes(id));
  if (q.type === 'mc') return correct ? ok[0] : pick(opts.filter(o => !ok.includes(o)), r);
  if (q.type === 'ms') {
    if (correct) return ok.slice();
    const wrong = opts.filter(o => !ok.includes(o));
    if (wrong.length && (ok.length < 2 || r.next() < 0.5)) return [...ok.slice(0, Math.max(0, ok.length - (ok.length > 1 ? 1 : 0))), pick(wrong, r)];
    return ok.slice(0, ok.length - 1).length ? ok.slice(0, ok.length - 1) : [pick(opts.filter(o => !ok.includes(o)), r)];
  }
  if (q.type === 'tf') return correct ? !!q.tf : !q.tf;
  const accs = (q.accepted ?? []).filter(a => a.trim());
  if (q.type === 'sa') return correct ? pick(accs, r) : wrongText(accs);
  const blanks = q.blanks ?? [];
  const firsts = blanks.map(b => b.acc.split('|')[0].trim());
  if (correct) return firsts;
  const bad = Math.floor(r.next() * blanks.length);
  return firsts.map((f, i) => i === bad ? wrongText([f]) : f);
}
function wrongText(accs: string[]): string {
  const a = accs[0] ?? '';
  const t = a.length > 2 ? a[0] + a[2] + a[1] + a.slice(3) : 'zzz';
  return accs.some(x => x.trim().toLowerCase() === t.trim().toLowerCase()) ? 'zzz' : t;
}

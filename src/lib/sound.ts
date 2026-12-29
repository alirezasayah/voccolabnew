// Sound: three separate settings, as in the prototype.
//  1. This device (learner phone or teacher computer): master volume, mute, and an on/off switch + volume per category. Kept in localStorage.
//  2. Classroom limit: the teacher can switch categories off, switch all class sounds off, or lower a volume ceiling. Arrives inside the session (runtime.sound); it is held in memory and never overwrites the learner's own settings.
//  3. Timer warnings on the teacher's computer (10 s, 5 s, 0 s) with their own switch.
// Effective volume = master x category volume, capped by the class ceiling. A learner can always go lower; a teacher can always silence a category for the class.
export const CATS = [
  { id: 'correct', name: 'Correct answer' }, { id: 'wrong', name: 'Incorrect answer' }, { id: 'coin', name: 'Coins and rewards' }, { id: 'timer', name: 'Timer warnings' },
  { id: 'round', name: 'New round or activity' }, { id: 'achievement', name: 'Achievement or unlock' }, { id: 'winner', name: 'Winner announcement' }, { id: 'class', name: 'Classroom notifications' },
] as const;
export type Cat = typeof CATS[number]['id'];
export interface DeviceSound { master: number; muted: boolean; cats: Record<Cat, { on: boolean; vol: number }> }
export interface ClassSound { all?: boolean; off?: Cat[]; max?: number }
const KEY = 'cc_snd_dev', TKEY = 'cc_snd_teacher';
export const defaultDevice = (): DeviceSound => ({ master: 0.8, muted: false, cats: Object.fromEntries(CATS.map(c => [c.id, { on: true, vol: c.id === 'wrong' ? 0.6 : 0.9 }])) as DeviceSound['cats'] });
const clamp = (n: unknown, d: number) => { const v = Number(n); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d; };
function read(key: string): unknown { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } }
function write(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable: keep in memory only */ } }
export function sanitizeDevice(raw: unknown): DeviceSound {
  const d = defaultDevice(); const r = (raw ?? {}) as Partial<DeviceSound>;
  d.master = clamp(r.master, d.master); d.muted = r.muted === true;
  for (const c of CATS) { const x = r.cats?.[c.id]; if (x) d.cats[c.id] = { on: x.on !== false, vol: clamp(x.vol, d.cats[c.id].vol) }; }
  return d;
}
let dev = sanitizeDevice(read(KEY)); let lim: ClassSound = {}; let ctx: AudioContext | null = null; const subs = new Set<() => void>();
export const getDevice = () => dev;
export function setDevice(next: DeviceSound) { dev = sanitizeDevice(next); write(KEY, dev); subs.forEach(f => f()); }
export function onSoundChange(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
export function setClassLimit(l: unknown) { const r = (l ?? {}) as ClassSound; lim = { all: r.all === true, off: Array.isArray(r.off) ? r.off.filter((x): x is Cat => CATS.some(c => c.id === x)) : [], max: r.max === undefined ? 1 : clamp(r.max, 1) }; subs.forEach(f => f()); }
export const getClassLimit = () => lim;
export const classRestricted = () => !!(lim.all || lim.off?.length || (lim.max ?? 1) < 1);
/** Volume (0..1) a category will play at right now. */
export function effective(cat: Cat, d: DeviceSound = dev, l: ClassSound = lim): number {
  if (d.muted || l.all || l.off?.includes(cat) || !d.cats[cat].on) return 0;
  return Math.min(d.master * d.cats[cat].vol, l.max ?? 1) * 1;
}
type Note = [number, number, number]; // frequency Hz, start s, length s
const TONES: Record<Cat, Note[]> = {
  correct: [[660, 0, 0.12], [880, 0.12, 0.18]], wrong: [[330, 0, 0.16], [294, 0.16, 0.22]], coin: [[988, 0, 0.07], [1319, 0.07, 0.16]], timer: [[880, 0, 0.12]],
  round: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.16]], achievement: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.25]], winner: [[523, 0, 0.14], [659, 0.14, 0.14], [784, 0.28, 0.14], [1047, 0.42, 0.4]], class: [[740, 0, 0.1], [740, 0.16, 0.1]],
};
function tone(notes: Note[], vol: number) {
  if (vol <= 0) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
    ctx = ctx ?? new AC(); if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const [f, at, len] of notes) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.3), t0 + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len); o.connect(g); g.connect(ctx.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.02); }
  } catch { /* audio is optional */ }
}
export function play(cat: Cat) { tone(TONES[cat], effective(cat)); }
/** Test button: plays at the device's own level, ignoring the class limit, so the person can hear what they set. */
export function test(cat: Cat) { tone(TONES[cat], effective(cat, dev, {})); }
// Teacher computer: timer warnings only.
export const teacherTimerSound = (): boolean => (read(TKEY) as { timer?: boolean } | null)?.timer !== false;
export function setTeacherTimerSound(on: boolean) { write(TKEY, { timer: on }); }
export const timerBeep = (stage: 10 | 5 | 0) => tone(stage === 0 ? [[440, 0, 0.35]] : [[stage === 10 ? 660 : 880, 0, 0.12]], 0.8);

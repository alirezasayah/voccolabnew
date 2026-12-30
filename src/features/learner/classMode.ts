// Class-activity helpers: who may answer, and per-learner option order. Pure so they can be tested.
export interface SpotInfo { classAll: boolean; spotId: string | null; mine: boolean; blocked: boolean }
export function spotInfo(mode: string, settings: Record<string, any> | undefined, runtime: Record<string, any> | undefined, me: string): SpotInfo {
  const pick = mode === 'class' ? String(settings?.pm?.class?.pick ?? 'all') : 'all';
  const spotId = runtime?.spot ? String(runtime.spot) : null;
  if (pick === 'all') return { classAll: true, spotId, mine: false, blocked: false };
  const mine = spotId === me; return { classAll: false, spotId, mine, blocked: !mine };
}
function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** Stable shuffle: the same learner always sees the same order for a question; different learners differ. */
export function shuffleFor<T extends { id: string }>(items: T[], seed: string): T[] {
  return items.map(x => ({ x, k: hash(seed + '|' + x.id) })).sort((a, b) => a.k - b.k || (a.x.id < b.x.id ? -1 : 1)).map(o => o.x);
}

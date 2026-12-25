// Pair / group planning. Ported from the prototype (planGroups). The teacher's client computes the plan and sends it to
// the set_groups RPC, which validates membership on the server.
import type { GroupPlanInput } from './types';
export type Rng = () => number;
export function shuffled<T>(a: T[], rng: Rng = Math.random): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export function planGroups(ids: string[], a: GroupPlanInput, manual: Record<string, number> = {}, rng: Rng = Math.random): string[][] {
  const m = a.mode;
  if (m !== 'pair' && m !== 'group') return [];
  const pm = a.pm[m] || {}, n = ids.length;
  if (!n) return [];
  const size = m === 'pair' ? 2 : pm.by === 'count' ? Math.max(2, Math.ceil(n / Math.max(1, +(pm.count || 1)))) : Math.max(2, +(pm.size || 3));
  if (pm.assign === 'manual') {
    const gs: Record<number, string[]> = {};
    ids.forEach(id => { const k = +manual[id] || 0; if (k) (gs[k] = gs[k] || []).push(id); });
    const out = Object.keys(gs).map(Number).sort((x, y) => x - y).map(k => gs[k]);
    ids.filter(id => !(+manual[id] > 0)).forEach(id => { const t = out.find(g => g.length < size); t ? t.push(id) : out.push([id]); });
    return out.filter(g => g.length);
  }
  const order = pm.random ? shuffled(ids, rng) : ids.slice(), out: string[][] = [];
  if (m === 'group' && pm.by === 'count') {
    const k = Math.max(1, +(pm.count || 1));
    for (let i = 0; i < k; i++) out.push([]);
    order.forEach((id, i) => out[i % k].push(id));
    return out.filter(g => g.length);
  }
  for (let i = 0; i < order.length; i += size) out.push(order.slice(i, i + size));
  if (out.length > 1 && out[out.length - 1].length === 1) { const l = out.pop()!; out[out.length - 1].push(l[0]); }
  return out;
}

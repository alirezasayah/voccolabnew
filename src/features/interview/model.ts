// Interview content model (same shape the prototype uses: c.setA / c.setB / c.recip / c.same) and the pairing rules.
export interface Item { id: string; t: string }
export interface InterviewContent { recip: boolean; same: boolean; setA: Item[]; setB: Item[]; notes: boolean; expr: string }
export interface InterviewDoc { title: string; instr: string; level?: string; mode: 'pair'; set: Record<string, unknown>; pm: { pair: { assign: 'auto'; random: boolean; note: string } }; cap: Record<string, unknown>; c: InterviewContent }
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
export const blankInterview = (): InterviewDoc => ({ title: '', instr: 'Work with your partner. Take turns asking and answering.', mode: 'pair', set: {}, pm: { pair: { assign: 'auto', random: true, note: '' } }, cap: {},
  c: { recip: true, same: true, setA: [{ id: uid('i'), t: '' }], setB: [], notes: true, expr: '' } });
const filled = (xs: Item[]) => xs.filter(x => x.t.trim());
/** Mirrors the prototype's rule: at least one question for A; if partners swap with different sets, B needs one too. */
export function interviewIssues(c: InterviewContent): string[] {
  const r: string[] = [];
  if (!filled(c.setA).length) r.push('Add at least one question for Partner A');
  if (c.recip && !c.same && !filled(c.setB).length) r.push('Add at least one question for Partner B');
  return r;
}
/** Questions a learner asks in their role, and the ones their partner asks them. Roles beyond B (a group of three) follow B's rules. */
export function questionsFor(c: InterviewContent, role: string): { ask: Item[]; answer: Item[] } {
  const a = filled(c.setA), b = c.same ? a : filled(c.setB);
  const isA = role === 'A';
  if (!c.recip) return isA ? { ask: a, answer: [] } : { ask: [], answer: a };
  return isA ? { ask: a, answer: b } : { ask: b, answer: a };
}
export function pairPlan(ids: string[], shuffle: (a: string[]) => string[]): { label: string; members: { participant: string; role: string }[] }[] {
  const order = shuffle(ids.slice()), out: string[][] = [];
  for (let i = 0; i < order.length; i += 2) out.push(order.slice(i, i + 2));
  if (out.length > 1 && out[out.length - 1].length === 1) { const l = out.pop()!; out[out.length - 1].push(l[0]); }
  return out.map((g, i) => ({ label: 'Pair ' + (i + 1), members: g.map((id, j) => ({ participant: id, role: ['A', 'B', 'C'][j] ?? 'C' })) }));
}

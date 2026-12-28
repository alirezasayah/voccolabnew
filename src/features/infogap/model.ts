// Information gap: content model (prototype shape: c.task, c.maxTries, c.rA, c.rB, c.fields[{id,label,value,owner,alts,at,cs,pt}]) and pairing.
// The correct values are NOT available to learners: the database moves them out of the session snapshot (migration 0012).
export interface Field { id: string; label: string; value: string; owner: 'A' | 'B'; at: string; alts: string; cs: boolean; pt: boolean }
export interface InfogapContent { task: string; maxTries: number; rA: string; rB: string; expr: string; fields: Field[] }
export interface InfogapDoc { title: string; instr: string; level?: string; mode: 'pair'; set: Record<string, unknown>; pm: { pair: { assign: 'auto'; random: boolean; note: string } }; cap: Record<string, unknown>; c: InfogapContent }
export interface PublicField { id: string; label: string; owner: 'A' | 'B' }
export type FieldState = 'ok' | 'bad' | 'miss';
export interface IgCard { role: 'A' | 'B' | null; own?: { id: string; label: string; value: string }[]; reveal?: { id: string; value: string }[] | null;
  result?: { fs: Record<string, FieldState>; ok: number; total: number; done: boolean; locked: boolean; tries: number; answers: Record<string, string> } | null }
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
export const blankField = (owner: 'A' | 'B'): Field => ({ id: uid('f'), label: '', value: '', owner, at: 'auto', alts: '', cs: false, pt: true });
export const blankInfogap = (): InfogapDoc => ({ title: '', instr: 'You each know half of the information. Ask questions and fill in the shared card. Do not show your card.', mode: 'pair', set: {}, pm: { pair: { assign: 'auto', random: true, note: '' } }, cap: {},
  c: { task: '', maxTries: 0, rA: '', rB: '', expr: '', fields: [blankField('A'), blankField('B')] } });
export function infogapIssues(c: InfogapContent): string[] {
  const r: string[] = [];
  if (!c.task.trim()) r.push('Shared task is required');
  if (!c.rA.trim() || !c.rB.trim()) r.push('Give both roles a name');
  if (c.fields.length < 2) r.push('Add at least two information fields');
  c.fields.forEach((f, i) => { if (!f.label.trim() || !f.value.trim()) r.push(`Field ${i + 1}: label and value are required`); });
  if (!(c.fields.some(f => f.owner === 'A') && c.fields.some(f => f.owner === 'B'))) r.push('Give each role at least one field');
  if (!(c.maxTries >= 0 && c.maxTries <= 10)) r.push('Attempts must be between 0 and 10');
  return r;
}
/** Pairs only. An odd learner stays unpaired (no rule for a third person in an information gap has been defined). */
export function strictPairs(ids: string[], shuffle: (a: string[]) => string[]) {
  const o = shuffle(ids.slice()), out: { label: string; members: { participant: string; role: string }[] }[] = [];
  for (let i = 0; i + 1 < o.length; i += 2) out.push({ label: 'Pair ' + (out.length + 1), members: [{ participant: o[i], role: 'A' }, { participant: o[i + 1], role: 'B' }] });
  return out;
}
export const roleName = (c: Pick<InfogapContent, 'rA' | 'rB'>, role: 'A' | 'B') => (role === 'A' ? c.rA : c.rB);

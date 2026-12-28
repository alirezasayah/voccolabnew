// Find Someone Who: content model (same shape as the prototype: c.confirm, c.reuse, c.missions[{id,text,ask}]) and pure helpers.
export interface Mission { id: string; text: string; ask: string }
export interface FswContent { confirm: 'respondent' | 'self'; reuse: 'diff' | 'any'; missions: Mission[] }
export interface FswDoc { title: string; instr: string; level?: string; mode: 'class'; set: Record<string, unknown>; pm: Record<string, unknown>; cap: Record<string, unknown>; c: FswContent }
export type FswStatus = 'pending' | 'recorded' | 'confirmed' | 'rejected' | 'skipped';
export interface FswRecord { id: string; finder_id: string; mission_id: string; who_id: string | null; status: FswStatus; rejected_ids: string[] }
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
export const blankMission = (): Mission => ({ id: uid('m'), text: '', ask: '' });
export const blankFsw = (): FswDoc => ({ title: '', instr: 'Talk to your classmates. Find a different person for each statement.', mode: 'class', set: {}, pm: {}, cap: {}, c: { confirm: 'respondent', reuse: 'diff', missions: [blankMission()] } });
export function fswIssues(c: FswContent): string[] {
  const r: string[] = [];
  if (!c.missions.length) r.push('Add at least one mission');
  if (c.missions.length > 30) r.push('Maximum 30 missions');
  c.missions.forEach((m, i) => { if (!m.text.trim()) r.push(`Mission ${i + 1}: statement is required`); });
  return r;
}
const count = (rs: FswRecord[], st: FswStatus[]) => rs.filter(r => st.includes(r.status)).length;
export interface Progress { total: number; done: number; pending: number; skipped: number; finished: boolean; current: Mission | undefined }
/** A learner's progress: a mission counts when confirmed or recorded; the current one is the first without a record (or rejected). */
export function progress(c: FswContent, mine: FswRecord[]): Progress {
  const ms = c.missions.filter(m => m.text.trim()), by = new Map(mine.map(r => [r.mission_id, r]));
  const open = (m: Mission) => { const r = by.get(m.id); return !r || r.status === 'rejected'; };
  const cur = ms.find(open);
  const pending = count(mine, ['pending']);
  return { total: ms.length, done: count(mine, ['confirmed', 'recorded']), pending, skipped: count(mine, ['skipped']), finished: !cur && pending === 0, current: cur };
}
/** Classmates still choosable for a mission: not the learner, not someone who already said no, and (reuse = diff) not already used. */
export function available(c: FswContent, mine: FswRecord[], mission: Mission, people: { id: string }[]): { id: string }[] {
  const rej = mine.find(r => r.mission_id === mission.id)?.rejected_ids ?? [];
  const used = c.reuse === 'diff' ? mine.filter(r => r.mission_id !== mission.id && r.who_id && ['pending', 'recorded', 'confirmed'].includes(r.status)).map(r => r.who_id!) : [];
  return people.filter(p => !rej.includes(p.id) && !used.includes(p.id));
}

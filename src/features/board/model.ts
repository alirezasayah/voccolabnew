// Collaborative board content (prototype shape: c.type, c.topic, c.prompt, c.cats, c.starters, c.perms).
// Supported: categorized board, simple list, word cloud, mind map (ideas branch from the topic or from other ideas).
export type BoardType = 'cat' | 'list' | 'cloud' | 'mind';
export interface Cat { id: string; t: string }
export interface BoardPerms { add: boolean; editOwn: boolean; editOthers: boolean; move: boolean; del: boolean; approve: boolean; subcat: boolean }
export interface BoardContent { type: BoardType; topic: string; prompt: string; cats: Cat[]; starters: string[]; perms: BoardPerms; freq: boolean; merge: boolean }
export interface BoardDoc { title: string; instr: string; level?: string; mode: 'class'; set: Record<string, unknown>; pm: { class: { pick: 'all'; scoring: boolean; share: boolean; note: string } }; cap: Record<string, unknown>; c: BoardContent }
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
export const PERMS0: BoardPerms = { add: true, editOwn: true, editOthers: false, move: true, del: false, approve: false, subcat: false };
export const blankBoard = (): BoardDoc => ({ title: '', instr: 'Add your ideas to the shared board.', mode: 'class', set: {}, pm: { class: { pick: 'all', scoring: false, share: true, note: '' } }, cap: {},
  c: { type: 'cat', topic: '', prompt: '', cats: [{ id: uid('c'), t: '' }, { id: uid('c'), t: '' }], starters: [], perms: { ...PERMS0 }, freq: true, merge: true } });
export function boardIssues(c: BoardContent): string[] {
  const r: string[] = [];
  if (!c.topic.trim()) r.push('Add a topic for the board');
  if (c.type === 'cat') { const n = c.cats.filter(x => x.t.trim()).length; if (n < 2) r.push('Add at least two categories'); }
  return r;
}
/** Word cloud: identical ideas (ignoring case and spacing) are merged and counted. */
export function cloudWords(items: { body: string }[]): { text: string; count: number }[] {
  const m = new Map<string, { text: string; count: number }>();
  for (const i of items) { const k = i.body.trim().toLowerCase().replace(/\s+/g, ' '); if (!k) continue; const e = m.get(k); if (e) e.count++; else m.set(k, { text: i.body.trim(), count: 1 }); }
  return [...m.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
}

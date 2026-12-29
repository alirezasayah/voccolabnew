// Match & Build: content shapes follow the prototype (text only; pictures are not supported yet).
// The correct pairing / chain / sentence / categories / card faces are held by the database (migration 0014).
export type MbFormat = 'mpairs' | 'domino' | 'sbuild' | 'sortit' | 'memory';
export const MB_FORMATS: { id: MbFormat; name: string; blurb: string }[] = [
  { id: 'mpairs', name: 'Match pairs', blurb: 'Link each item on the left to its partner on the right.' },
  { id: 'domino', name: 'Dominoes', blurb: 'Build a chain: each tile must follow the one before it.' },
  { id: 'sbuild', name: 'Sentence builder', blurb: 'Put the chunks in order to make the sentence.' },
  { id: 'sortit', name: 'Sort it', blurb: 'Drop every item into the right category.' },
  { id: 'memory', name: 'Memory', blurb: 'Flip two cards at a time and find the matching pairs.' },
];
export const REL = [
  { id: 'wm', name: 'Word ↔ Meaning' }, { id: 'qa', name: 'Question ↔ Answer' }, { id: 'syn', name: 'Synonym ↔ Synonym' }, { id: 'tr', name: 'Translation' }, { id: 'any', name: 'Anything' },
];
export interface Side { t: string; img: string }
export interface PairRow { id: string; a: Side; b: Side }
export interface SentenceRow { id: string; text: string; chunks: string; custom: boolean }
export interface CatRow { id: string; name: string; items: { id: string; t: string; img: string }[] }
export interface MbOptions { time: number; shuffle: boolean; tries: number; diff: 'easy' | 'normal' | 'challenging'; pts: number; reveal: boolean }
export interface MbContent extends MbOptions { rel?: string; pairs?: PairRow[]; cards?: PairRow[]; items?: SentenceRow[]; shufChunks?: boolean; cats?: CatRow[]; use?: number }
export interface MbDoc { title: string; instr: string; level?: string; mode: 'solo' | 'group'; set: Record<string, unknown>; pm: Record<string, unknown>; cap: Record<string, unknown>; c: MbContent }
export const MB0: MbOptions = { time: 0, shuffle: true, tries: 0, diff: 'normal', pts: 10, reveal: false };
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const side = (): Side => ({ t: '', img: '' });
export const blankPair = (): PairRow => ({ id: uid('p'), a: side(), b: side() });
export const blankCat = (): CatRow => ({ id: uid('c'), name: '', items: [{ id: uid('i'), t: '', img: '' }] });
export const INSTR: Record<MbFormat, string> = {
  mpairs: 'Tap an item on the left, then its partner on the right. Press Check when you are ready.',
  domino: 'Tap the tile that comes next in the chain.',
  sbuild: 'Tap the chunks in the right order to build each sentence.',
  sortit: 'Tap an item, then tap the category it belongs to.',
  memory: 'Flip two cards. If they match, they stay open.',
};
export function blankMb(f: MbFormat): MbDoc {
  const c: MbContent = { ...MB0 };
  if (f === 'mpairs') { c.rel = 'wm'; c.pairs = [blankPair(), blankPair(), blankPair()]; }
  if (f === 'domino') c.cards = [blankPair(), blankPair(), blankPair()];
  if (f === 'memory') { c.pairs = [blankPair(), blankPair(), blankPair()]; c.use = 0; }
  if (f === 'sbuild') { c.items = [{ id: uid('s'), text: '', chunks: '', custom: false }]; c.shufChunks = true; }
  if (f === 'sortit') c.cats = [blankCat(), blankCat()];
  return { title: '', instr: INSTR[f], mode: 'solo', set: {}, pm: {}, cap: {}, c };
}
export const norm = (t: string) => t.trim().replace(/\s+/g, ' ');
export const splitChunks = (s: string) => s.split('|').map(x => x.trim()).filter(Boolean);
/** Suggest chunks by words (one chunk per word) when the teacher has not written their own. */
export const autoChunks = (text: string) => norm(text).split(' ').filter(Boolean).join(' | ');
export function mbIssues(f: MbFormat, c: MbContent): string[] {
  const r: string[] = []; const filled = (p: PairRow) => p.a.t.trim() && p.b.t.trim();
  if (!(c.time >= 0 && c.time <= 120)) r.push('Time limit must be between 0 and 120 minutes');
  if (!(c.tries >= 0 && c.tries <= 50)) r.push('Tries must be between 0 and 50');
  if (!(c.pts >= 1 && c.pts <= 100)) r.push('Points must be between 1 and 100');
  if (f === 'mpairs') { const n = (c.pairs ?? []).filter(filled).length; if (n < 2) r.push('Add at least 2 complete pairs'); if ((c.pairs ?? []).length > 20) r.push('At most 20 pairs'); }
  if (f === 'domino') { const n = (c.cards ?? []).filter(filled).length; if (n < 3) r.push('Add at least 3 complete tiles'); if ((c.cards ?? []).length > 12) r.push('At most 12 tiles'); }
  if (f === 'memory') { const n = (c.pairs ?? []).filter(filled).length; if (n < 2) r.push('Add at least 2 complete pairs'); if ((c.pairs ?? []).length > 12) r.push('At most 12 pairs'); }
  if (f === 'sbuild') {
    const it = c.items ?? []; if (!it.length) r.push('Add at least 1 sentence'); if (it.length > 15) r.push('At most 15 sentences');
    it.forEach((s, i) => { const ch = splitChunks(s.chunks); if (!s.text.trim()) r.push(`Sentence ${i + 1} is empty`); else if (ch.length < 2 || ch.length > 12) r.push(`Sentence ${i + 1}: use 2 to 12 chunks separated by |`); else if (norm(ch.join(' ')) !== norm(s.text)) r.push(`Sentence ${i + 1}: the chunks must spell the sentence exactly`); });
  }
  if (f === 'sortit') {
    const cs = c.cats ?? []; if (cs.length < 2 || cs.length > 6) r.push('Use 2 to 6 categories');
    cs.forEach((k, i) => { if (!k.name.trim()) r.push(`Category ${i + 1} needs a name`); if (!k.items.some(x => x.t.trim())) r.push(`Category ${i + 1} needs at least 1 item`); });
  }
  return r;
}
/** Teams of about `size` learners; a short last team is merged into the previous one. */
export function makeTeams(ids: string[], size: number, shuffle: (a: string[]) => string[]) {
  const o = shuffle(ids.slice()); const g: string[][] = [];
  for (let i = 0; i < o.length; i += size) g.push(o.slice(i, i + size));
  if (g.length > 1 && g[g.length - 1].length < 2) { const last = g.pop()!; g[g.length - 1].push(...last); }
  return g.map((m, i) => ({ label: 'Team ' + (i + 1), members: m.map(p => ({ participant: p, role: '' })) }));
}
// What the database returns while a learner plays.
export interface MbState { kind: MbFormat; pub: Record<string, any>; done: boolean; out: boolean; wrong: number; checks: number; points: number; bonus: number; left: number | null }
export interface MbView { state: MbState | null }
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

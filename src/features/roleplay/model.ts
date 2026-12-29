// Role-play: content (prototype shape: c.scenario, c.objective, c.timer, c.reflect, c.roles[{name,goal,priv,expr}], c.stages[{id,prompt}]).
// goal / private information / expressions are held by the database and delivered per role (migration 0013).
export interface RoleCard { name: string; goal: string; priv: string; expr: string }
export interface Stage { id: string; prompt: string }
export interface EvalConfig { self: { on: boolean; scale: 3 | 5 }; peer: { on: boolean; criteria: string[]; scale: 3 | 5; comment: 'off' | 'optional' | 'required' }; teacher: { on: boolean } }
export interface RoleplayContent { scenario: string; objective: string; timer: number; reflect: boolean; eval?: EvalConfig; roles: RoleCard[]; stages: Stage[] }
export interface RoleplayDoc { title: string; instr: string; level?: string; mode: 'pair'; set: Record<string, unknown>; pm: { pair: { assign: 'auto'; random: boolean; note: string } }; cap: Record<string, unknown>; c: RoleplayContent }
export interface RpCard { role: 'A' | 'B' | null; card?: RoleCard; progress?: { step: 'scene' | 'selfev' | 'peerev' | 'reflect' | 'done'; stage: number; deadline: string | null; reflection: string | null } | null }
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
export const blankEval = (): EvalConfig => ({ self: { on: false, scale: 5 }, peer: { on: false, criteria: ['Spoke clearly', 'Listened and responded'], scale: 3, comment: 'optional' }, teacher: { on: false } });
export const evalOf = (c: Pick<RoleplayContent, 'eval'>): EvalConfig => c.eval ?? blankEval();
export const TEACHER_VALUES = [{ v: 'meets', label: 'Meets the goal' }, { v: 'partly', label: 'Partly' }, { v: 'not yet', label: 'Not yet' }] as const;
export const SCALE_WORDS: Record<3 | 5, string[]> = { 3: ['Not yet', 'Partly', 'Yes'], 5: ['Not at all', 'A little', 'Some', 'Mostly', 'Fully'] };
/** Average of peer ratings given to one learner (all criteria, all raters), or null when nobody rated. */
export function peerAverage(rows: { rating: Record<string, number> }[]): number | null {
  const v = rows.flatMap(r => Object.values(r.rating)).filter(x => typeof x === 'number');
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}
export const blankRole = (): RoleCard => ({ name: '', goal: '', priv: '', expr: '' });
export const blankRoleplay = (): RoleplayDoc => ({ title: '', instr: 'Read your private role card, then act out the scene. Improvise. There is no script.', mode: 'pair', set: {}, pm: { pair: { assign: 'auto', random: true, note: '' } }, cap: {},
  c: { scenario: '', objective: '', timer: 5, reflect: true, roles: [blankRole(), blankRole()], stages: [{ id: uid('s'), prompt: '' }] } });
export function roleplayIssues(c: RoleplayContent): string[] {
  const r: string[] = [];
  if (!c.scenario.trim()) r.push('Setting is required');
  if (!c.objective.trim()) r.push('Shared task is required');
  c.roles.forEach((x, i) => { if (!x.name.trim() || !x.goal.trim()) r.push(`Role ${i + 1}: name and goal are required`); });
  if (!c.stages.some(s => s.prompt.trim())) r.push('Add at least one stage prompt');
  if (!(c.timer >= 0 && c.timer <= 120)) r.push('Timer must be between 0 and 120 minutes');
  if (c.eval?.peer.on && !c.eval.peer.criteria.some(x => x.trim())) r.push('Partner rating needs at least one criterion');
  if ((c.eval?.peer.criteria.length ?? 0) > 5) r.push('Use at most 5 partner rating criteria');
  return r;
}
export type CardKind = 'set' | 'goal' | 'priv' | 'expr';
/** Cards a learner reads before the scene: setting, goal, private information (if any), expressions (if any). */
export function cardsFor(r: Pick<RoleCard, 'priv' | 'expr'>): CardKind[] {
  const k: CardKind[] = ['set', 'goal'];
  if (r.priv.trim()) k.push('priv');
  if (r.expr.split('\n').some(x => x.trim())) k.push('expr');
  return k;
}
export const exprLines = (expr: string) => expr.split('\n').map(x => x.trim()).filter(Boolean);
export const activeStages = (c: Pick<RoleplayContent, 'stages'>) => c.stages.filter(s => s.prompt.trim());
export function remaining(deadline: string | null, now: number): number | null { return deadline ? Math.max(0, Math.round((Date.parse(deadline) - now) / 1000)) : null; }
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

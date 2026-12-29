import type { Stage } from '../../planner/types';
/** Where a teacher edits an activity of this family and format. */
export function editorPath(family: string, format: string, id: string): string {
  if (family === 'match_build') return `/teacher/mb/${format}/${id}`;
  if (format === 'quiz') return `/teacher/activity/${id}`;
  return `/teacher/${format}/${id}`;
}
export const AUDIT_LABEL: Record<string, string> = { passed: 'Passed', passed_with_warnings: 'Passed with warnings', needs_review: 'Needs your review', failed: 'Failed', not_audited: 'Not checked' };
export const STATE_LABEL = { pending: 'To do', running: 'Running', done: 'Done', skipped: 'Skipped' } as const;
/** The activity document the planner proposes for a stage. The editors check it again; missing content stays missing. */
export function stageToActivity(st: Stage): { family: string; format: string; doc: Record<string, unknown> } | null {
  const t = st.task; if (!t) return null;
  const cfg = t.config as Record<string, any>; const c = { ...(cfg.c ?? {}) };
  if ((t.format === 'mpairs' || t.format === 'memory') && Array.isArray(c.pairs)) c.pairs = c.pairs.map((p: any, i: number) => ({ id: p.id ?? 'p' + (i + 1), a: { t: p.a?.t ?? p.a ?? '', img: '' }, b: { t: p.b?.t ?? p.b ?? '', img: '' } }));
  const mode = ['solo', 'pair', 'group', 'class'].includes(String(cfg.mode)) ? String(cfg.mode) : 'solo';
  return { family: t.family, format: t.format, doc: { title: st.title.slice(0, 160), instr: st.studentInstructions || cfg.instr || '', level: cfg.level ?? '', mode: t.format === 'mpairs' || t.format === 'domino' || t.format === 'sbuild' || t.format === 'sortit' || t.format === 'memory' ? (mode === 'group' ? 'group' : 'solo') : mode, set: cfg.set ?? {}, pm: {}, cap: {}, c } };
}

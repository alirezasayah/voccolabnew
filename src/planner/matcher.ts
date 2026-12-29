// Component 4 (baseline): Capability Matcher. Hard interaction constraints are applied BEFORE ranking; a format name is never
// matched from a keyword alone. When nothing satisfies the constraints a CapabilityGap is returned (never a fabricated feature).
import { Capability, CapabilityGap, Needs, Registry, Runtime, TaskPlan, Variant } from './types';
import { usableOn } from './registry-core';
export interface MatchResult { taskId: string; capability?: Capability; variant?: Variant; gap?: CapabilityGap; rejected: { capabilityId: string; reason: string }[]; runtime: Runtime }
function candidates(reg: Registry, t: TaskPlan): Capability[] {
  const k = t.needs.kind, txt = t.actions.map(a => a.text).join(' ').toLowerCase();
  const byId = (...ids: string[]) => reg.capabilities.filter(c => ids.includes(c.id));
  const fam = (f: string) => reg.capabilities.filter(c => c.family === f);
  switch (k) {
    case 'quiz': return byId('answer_check.quiz');
    case 'interview': return byId('exchange_interview.interview');
    case 'questionnaire': return byId('exchange_interview.questionnaire');
    case 'fsw': return byId('exchange_interview.fsw');
    case 'infogap': return byId('exchange_interview.infogap');
    case 'roleplay': return byId('exchange_interview.roleplay');
    case 'board': return byId('exchange_interview.board');
    case 'sentence_production': return t.needs.participation === 'whole_class' ? byId('exchange_interview.board') : byId('answer_check.quiz');
    case 'match': return /\border\b|\bsentence\b/.test(txt) ? byId('match_build.sbuild') : /\bmemory\b/.test(txt) ? byId('match_build.memory') : /\bdomino/.test(txt) ? byId('match_build.domino') : /\bsort\b|\bcategor/.test(txt) ? byId('match_build.sortit') : byId('match_build.mpairs');
    case 'discussion': return fam('discuss_decide');
    case 'describe_guess': return fam('describe_guess');
    default: return [];
  }
}
export function variantsFor(c: Capability, n: Needs): { v?: Variant; why?: string } {
  const want = n.participation === 'teams' ? 'small_groups' : n.participation;
  const vs = c.variants.filter(v => v.mode === want);
  if (!vs.length) return { why: `does not support ${want} participation (supports: ${c.participation_modes.join(', ') || 'none'})` };
  const ok = vs.find(v =>
    (!n.hiddenInformation || c.hidden_information) &&
    (!n.sharedWorkspace || v.workspace.includes('shared_class')) &&
    (n.selection === 'none' || v.student_selection.includes(n.selection)));
  if (!ok) {
    if (n.hiddenInformation && !c.hidden_information) return { why: 'cannot keep information hidden between learners' };
    if (n.sharedWorkspace && !vs.some(v => v.workspace.includes('shared_class'))) return { why: 'has no shared class workspace in this mode' };
    return { why: `does not support ${n.selection} student selection in ${want} mode` };
  }
  return { v: ok };
}
export function matchTask(t: TaskPlan, reg: Registry, runtime: Runtime = 'prototype'): MatchResult {
  const rejected: MatchResult['rejected'] = [], cs = candidates(reg, t);
  const gap = (reason: string): MatchResult => ({ taskId: t.id, rejected, runtime, gap: { stepIds: t.stepIds, need: `${t.needs.kind} (${t.needs.participation}${t.needs.selection !== 'none' ? ', ' + t.needs.selection + ' selection' : ''}${t.needs.hiddenInformation ? ', hidden information' : ''}${t.needs.sharedWorkspace ? ', shared class workspace' : ''})`, reason, severity: 'critical' } });
  if (!cs.length) return gap(t.needs.kind === 'unknown' ? 'instruction type not recognised by the baseline interpreter' : `no capability exists in the registry for "${t.needs.kind}"`);
  const ok: { c: Capability; v: Variant }[] = [];
  for (const c of cs) {
    if (!usableOn(c, runtime)) { rejected.push({ capabilityId: c.id, reason: c.status === 'planned' ? 'planned only: no engine exists' : `not runnable on the ${runtime} runtime (status ${c.status})` }); continue; }
    const { v, why } = variantsFor(c, t.needs);
    if (!v) { rejected.push({ capabilityId: c.id, reason: why! }); continue; }
    ok.push({ c, v });
  }
  if (!ok.length) return gap(rejected.map(r => `${r.capabilityId}: ${r.reason}`).join('; '));
  ok.sort((a, b) => Number(b.c.status === 'available') - Number(a.c.status === 'available') || Number(b.v.default) - Number(a.v.default));
  return { taskId: t.id, capability: ok[0].c, variant: ok[0].v, rejected, runtime };
}

// Orchestration: analyse -> plan -> match -> generate -> audit/simulate -> bounded repair -> honest report.
import { AuditReport, Lesson, Registry, Runtime, Trace } from './types';
import { LessonProvider, RuleBasedProvider, validateProviderOutput } from './provider';
import { buildLesson, stagesAndTrace } from './generator';
import { audit, report } from './audit';
import { variantsFor } from './matcher';
export const MAX_REPAIRS = 3;
export interface Options { registry: Registry; runtime?: Runtime; provider?: LessonProvider; title?: string }
export async function generateLesson(source: string, o: Options): Promise<{ lesson: Lesson; audit: AuditReport }> {
  const runtime = o.runtime || 'prototype', p = o.provider || RuleBasedProvider;
  if (!source.trim()) throw new Error('empty lesson plan');
  const out = await p.analyse(source), bad = validateProviderOutput(out);
  if (bad.length) throw new Error('provider output rejected: ' + bad.join('; '));
  let lesson = buildLesson(source, out.steps, out.actions, o.registry, runtime, { kind: p.kind, model: p.model }, o.title);
  return auditAndRepair(lesson, o.registry, runtime);
}
/** Bounded repair loop: only mechanical, content-preserving repairs. Never fabricates content; unresolved issues stay in the report. */
export function auditAndRepair(lesson: Lesson, reg: Registry, runtime: Runtime = 'prototype'): { lesson: Lesson; audit: AuditReport } {
  const repairs: string[] = []; let attempts = 0;
  while (attempts < MAX_REPAIRS) {
    const fs = audit(lesson, reg, runtime).filter(f => f.repairable); if (!fs.length) break; attempts++;
    for (const f of fs) {
      if (f.layer === 'source_fidelity' && f.stepId && /no trace|missing stage|does not list/.test(f.message)) {
        const s = lesson.sourceSteps.find(x => x.id === f.stepId)!; let st = lesson.stages.find(x => x.sourceStepIds.includes(s.id)) || lesson.stages[lesson.stages.length - 1];
        if (st) { if (!st.sourceStepIds.includes(s.id)) st.sourceStepIds.push(s.id); lesson.traceability = lesson.traceability.filter(t => t.stepId !== s.id); lesson.traceability.push({ stepId: s.id, text: s.text, meaning: 'repaired', destination: st.id, decision: 'included_in_task', explanation: 'Trace rebuilt by the repair loop.' } as Trace); repairs.push(`rebuilt trace for ${s.id}`); }
      } else if (f.message.includes('no valid duration') && f.stageId) { lesson.stages.find(s => s.id === f.stageId)!.minutes = 5; repairs.push(`default duration for ${f.stageId}`); }
      else if (f.message.includes('order is')) { lesson.stages.forEach((s, i) => (s.order = i + 1)); repairs.push('renumbered stages'); }
      else if (f.message.includes('sits in a required stage') && f.stageId) { const st = lesson.stages.find(s => s.id === f.stageId)!; if (st.sourceStepIds.every(id => lesson.sourceSteps.find(x => x.id === id)?.optional)) { st.optional = true; repairs.push(`marked ${st.id} optional`); } }
      else if (f.layer === 'interaction_compatibility' && f.stageId) {
        const st = lesson.stages.find(s => s.id === f.stageId)!, c = reg.capabilities.find(x => x.id === st.task?.capabilityId);
        const { v, why } = c && st.interaction ? variantsFor(c, st.interaction) : { v: undefined, why: 'capability missing' };
        if (v && st.task) { st.task.mode = v.prototypeMode; st.task.config.mode = v.prototypeMode; repairs.push(`aligned mode of ${st.id} to ${v.prototypeMode}`); }
        else if (st.task) { lesson.gaps.push({ stepIds: st.sourceStepIds, need: st.interaction?.kind || 'task', reason: why || 'incompatible', severity: 'critical' }); st.task = null; st.type = 'teacher_led'; lesson.traceability.filter(t => t.destination === st.id).forEach(t => { t.decision = 'unsupported'; t.explanation = 'Repair: incompatible capability removed; kept as teacher-led stage.'; }); repairs.push(`converted ${st.id} to teacher-led with a capability gap`); }
      }
    }
  }
  return { lesson, audit: report(lesson, reg, runtime, repairs, attempts) };
}

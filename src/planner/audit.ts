// Component 6: Auditor. Four layers. Pedagogy checks are HEURISTIC (not a teacher's judgement) and labelled so.
import { AuditFinding, AuditReport, Lesson, Registry, Runtime } from './types';
import { usableOn } from './registry-core';
import { variantsFor } from './matcher';
import { validateConfig } from './contracts';
import { simulate } from './simulator';
let n = 0; const F = (layer: string, severity: AuditFinding['severity'], message: string, x: Partial<AuditFinding> = {}): AuditFinding => ({ id: 'F' + ++n, layer, severity, message, ...x });
export function audit(l: Lesson, reg: Registry, runtime: Runtime = 'prototype'): AuditFinding[] {
  const f: AuditFinding[] = [], stageIds = new Set(l.stages.map(s => s.id));
  // 1 source fidelity
  for (const s of l.sourceSteps) {
    const t = l.traceability.find(x => x.stepId === s.id);
    if (!t) { f.push(F('source_fidelity', 'critical', `Source step ${s.id} has no trace: "${s.text.slice(0, 60)}"`, { stepId: s.id, repairable: true })); continue; }
    if (!t.destination || !stageIds.has(t.destination)) f.push(F('source_fidelity', 'critical', `Step ${s.id} points to a missing stage`, { stepId: s.id, repairable: true }));
    const st = l.stages.find(x => x.id === t.destination);
    if (st && !st.sourceStepIds.includes(s.id)) f.push(F('source_fidelity', 'critical', `Stage ${st.id} does not list source step ${s.id}`, { stepId: s.id, repairable: true }));
    if (st && !st.teacherInstructions.includes(s.text.split('\n')[0])) f.push(F('source_fidelity', 'warning', `Stage ${st.id} does not preserve the wording of step ${s.id}`, { stepId: s.id }));
    if (s.optional && st && !st.optional) f.push(F('source_fidelity', 'warning', `Optional step ${s.id} sits in a required stage`, { stepId: s.id, stageId: st.id, repairable: true }));
    if (t.decision === 'unsupported' && !l.gaps.some(g => g.stepIds.includes(s.id))) f.push(F('source_fidelity', 'critical', `Step ${s.id} is marked unsupported but no capability gap is reported`, { stepId: s.id }));
  }
  for (const s of l.stages) for (const id of s.sourceStepIds) if (!l.sourceSteps.some(x => x.id === id)) f.push(F('source_fidelity', 'critical', `Stage ${s.id} cites unknown step ${id}`, { stageId: s.id }));
  // 2 pedagogy (heuristic)
  const interactive = l.stages.filter(s => s.task);
  if (!interactive.length) f.push(F('pedagogy_heuristic', 'warning', 'No stage has a runnable student task; the lesson is entirely teacher-led or gaps.'));
  l.stages.forEach(s => { if (s.minutes > 25) f.push(F('pedagogy_heuristic', 'warning', `Stage ${s.id} is ${s.minutes} min, long for one task`, { stageId: s.id })); if (!(s.minutes > 0)) f.push(F('pedagogy_heuristic', 'warning', `Stage ${s.id} has no valid duration`, { stageId: s.id, repairable: true })); });
  const q = l.stages.findIndex(s => s.type === 'quiz'), firstOther = l.stages.findIndex(s => s.type !== 'quiz');
  if (q === 0 && l.stages.length > 1 && firstOther > 0) f.push(F('pedagogy_heuristic', 'info', 'A quiz opens the lesson with no preceding presentation (may be intended as a diagnostic).'));
  // 3 interaction compatibility
  for (const s of l.stages) if (s.task && s.interaction) {
    const c = reg.capabilities.find(x => x.id === s.task!.capabilityId);
    if (!c) { f.push(F('interaction_compatibility', 'critical', `Stage ${s.id}: capability ${s.task.capabilityId} not in registry`, { stageId: s.id })); continue; }
    if (!usableOn(c, runtime)) f.push(F('interaction_compatibility', 'critical', `Stage ${s.id}: ${c.id} is not runnable on ${runtime}`, { stageId: s.id }));
    else if (c.status !== 'available') f.push(F('interaction_compatibility', 'warning', `Stage ${s.id}: ${c.id} runs in the prototype only; it cannot be launched on the server runtime yet`, { stageId: s.id }));
    const { v, why } = variantsFor(c, s.interaction);
    if (!v) f.push(F('interaction_compatibility', 'critical', `Stage ${s.id}: ${c.id} ${why}`, { stageId: s.id, repairable: true }));
    else if (v.prototypeMode !== s.task.mode) f.push(F('interaction_compatibility', 'critical', `Stage ${s.id}: task mode "${s.task.mode}" does not match required participation ("${v.prototypeMode}")`, { stageId: s.id, repairable: true }));
  }
  // 4 technical
  const ids = new Set<string>(); l.stages.forEach((s, i) => { if (ids.has(s.id)) f.push(F('technical', 'critical', `Duplicate stage id ${s.id}`)); ids.add(s.id); if (s.order !== i + 1) f.push(F('technical', 'warning', `Stage ${s.id} order is ${s.order}, expected ${i + 1}`, { stageId: s.id, repairable: true })); });
  if (l.registryVersion !== reg.registryVersion) f.push(F('technical', 'warning', `Lesson generated against registry ${l.registryVersion}, current is ${reg.registryVersion}`));
  for (const s of interactive) { const t = s.task!, c = reg.capabilities.find(x => x.id === t.capabilityId);
    if (t.contentStatus === 'needs_content') f.push(F('technical', 'warning', `Stage ${s.id} needs content from the teacher (not present in the source; nothing was invented)`, { stageId: s.id }));
    else { const e = validateConfig(c?.configContract, t.config); if (e.length) f.push(F('technical', 'critical', `Stage ${s.id} configuration invalid: ${e.join('; ')}`, { stageId: s.id })); } }
  return f;
}
export function report(l: Lesson, reg: Registry, runtime: Runtime, repairs: string[], attempts: number): AuditReport {
  const findings = audit(l, reg, runtime), simulations = simulate(l, reg);
  const traced = l.sourceSteps.filter(s => l.traceability.some(t => t.stepId === s.id)).length;
  const crit = findings.some(f => f.severity === 'critical') || simulations.some(s => !s.passed && !/content missing/.test(s.detail));
  const open = l.gaps.length > 0 || l.stages.some(s => s.task?.contentStatus === 'needs_content');
  const overall: AuditReport['overall'] = crit ? 'failed' : open ? 'needs_review' : findings.some(f => f.severity === 'warning') ? 'passed_with_warnings' : 'passed';
  return { overall, sourceCoverage: { total: l.sourceSteps.length, traced, missing: l.sourceSteps.filter(s => !l.traceability.some(t => t.stepId === s.id)).map(s => s.id) }, findings, simulations, repairs, repairAttempts: attempts,
    remainingLimitations: ['Generated by the offline rule-based baseline, not an AI model.', 'Pedagogy checks are heuristics, not a teacher\'s judgement.', 'Simulations marked "contract" only check configuration; "executed" ones ran the real grading/grouping/picker code, not a live classroom.', ...l.gaps.map(g => `Capability gap: ${g.need} - ${g.reason}`)] };
}

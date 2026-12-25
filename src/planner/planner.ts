// Component 3 (baseline): Classroom Interaction Planner. Groups atomic actions into tasks and derives the interaction needs
// of each task BEFORE any activity format is considered.
import { AtomicAction, Needs, StageType, TaskPlan } from './types';
const INTERACTIVE = new Set(['board', 'sentence_production', 'interview', 'questionnaire', 'fsw', 'quiz', 'match', 'infogap', 'roleplay', 'discussion', 'describe_guess']);
const SETUP = /^(write|draw|show|read|introduce|model|present)\b/i;
const SUPPORT = /^(monitor|check|give feedback|correct|praise|listen|circulate|help)\b/i;
interface G { actions: AtomicAction[]; kind: string; needs: Needs; optional: boolean }
const mergeNeeds = (a: Needs, b: Needs): Needs => ({ ...a, hiddenInformation: a.hiddenInformation || b.hiddenInformation, answerKey: a.answerKey || b.answerKey, sharedWorkspace: a.sharedWorkspace || b.sharedWorkspace, selection: a.selection !== 'none' ? a.selection : b.selection, interaction: [...new Set([...a.interaction, ...b.interaction])], teacher: [...new Set([...a.teacher, ...b.teacher])] });
export function planTasks(actions: AtomicAction[]): TaskPlan[] {
  const gs: G[] = [];
  for (const a of actions) {
    const k = a.needs.kind, last = gs[gs.length - 1];
    if (last && last.optional === a.optional) {
      if (k === last.kind && k !== 'unknown' && a.needs.participation === last.needs.participation) { last.actions.push(a); last.needs = mergeNeeds(last.needs, a.needs); continue; }
      if (k === 'unknown' && last.kind === 'match' && /\s[-–—=:]\s/.test(a.text)) { last.actions.push(a); continue; }
      if (k === 'teacher_led' && INTERACTIVE.has(last.kind) && SUPPORT.test(a.text.trim())) { last.actions.push(a); last.needs = mergeNeeds(last.needs, a.needs); continue; }
      if ((last.kind === 'teacher_led' || last.kind === 'unknown') && last.actions.length === 1 && (last.kind === 'unknown' || SETUP.test(last.actions[0].text.trim())) && INTERACTIVE.has(k)) { last.actions.push(a); last.kind = k; last.needs = mergeNeeds(a.needs, last.needs); last.needs.kind = k; last.needs.participation = a.needs.participation; continue; }
    }
    gs.push({ actions: [a], kind: k, needs: { ...a.needs }, optional: a.optional });
  }
  return gs.map((g, i) => ({ id: 'T' + (i + 1), stageType: stageTypeOf(g, i), actions: g.actions, stepIds: g.actions.map(a => a.stepId), needs: { ...g.needs, kind: g.kind }, optional: g.optional }));
}
function stageTypeOf(g: G, i: number): StageType {
  if (g.optional) return 'optional_extension';
  const t = g.actions.map(a => a.text).join(' ').toLowerCase();
  if (g.kind === 'teacher_led' || g.kind === 'unknown') return i === 0 ? 'teacher_introduction' : 'teacher_led';
  if (g.kind === 'quiz') return 'quiz';
  if (/\belicit\b|\bbrainstorm\b/.test(t)) return 'elicitation';
  if (g.needs.participation === 'pairwork') return 'pairwork';
  if (g.needs.participation === 'small_groups' || g.needs.participation === 'teams') return 'groupwork';
  if (g.needs.participation === 'whole_class') return 'whole_class_activity';
  return 'interactive_task';
}

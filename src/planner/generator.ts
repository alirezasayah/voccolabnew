// Component 5 (baseline): Lesson Generator. Builds Lesson JSON ONLY from content present in the source text.
// It never invents an answer key, role card or hidden information: missing content => contentStatus 'needs_content'.
import { AtomicAction, CapabilityGap, Lesson, Needs, Registry, Runtime, SourceStep, Stage, TaskConfig, TaskPlan, Trace } from './types';
import { MatchResult, matchTask } from './matcher';
import { planTasks } from './planner';
import { validateConfig } from './contracts';
export const GENERATION_VERSION = 'baseline-1.0.0';
const MODE: Record<string, string> = { individual: 'solo', pairwork: 'pair', small_groups: 'group', teams: 'group', whole_class: 'class', teacher_led: 'class' };
const MIN: Record<string, number> = { teacher_introduction: 3, presentation: 5, elicitation: 5, interactive_task: 8, speaking_practice: 8, pairwork: 8, groupwork: 10, whole_class_activity: 6, quiz: 6, review: 4, feedback: 3, assessment: 10, optional_extension: 5, transition: 1, teacher_led: 3 };
const uid = (p: string, n: number) => p + n.toString(36).padStart(4, '0');
let seq = 0;
const nid = (p: string) => uid(p, ++seq);
/** explicit durations in the source ("5 minutes", "10 mins") win over defaults */
export function parseMinutes(text: string): number | null { const m = text.match(/\b(\d{1,2})\s*(?:min(?:ute)?s?)\b/i); return m ? +m[1] : null; }

// ---- content extraction (from source text only) ----
export function parseMCQs(text: string) {
  const blocks = text.split(/\n(?=[^\n]*\?\s*(?:\n|$))/).length > 1 ? text.split('\n') : text.split('\n');
  const qs: any[] = []; let cur: { stem: string; opts: string[]; ans?: string } | null = null;
  const flush = () => { if (cur && cur.opts.length >= 2) qs.push(cur); cur = null; };
  for (const raw of blocks) {
    const l = raw.trim(); if (!l) continue;
    const o = l.match(/^\(?([a-d])[.)]\s*(.+)$/i), a = l.match(/^(?:answer|key)\s*[:=]\s*(.+)$/i);
    if (o && cur) cur.opts.push(o[2].trim());
    else if (a && cur) cur.ans = a[1].trim();
    else { flush(); cur = { stem: l.replace(/^\d+[.)]\s*/, ''), opts: [] }; }
  }
  flush();
  return qs.map(q => { const letter = q.ans?.match(/^\(?([a-d])\)?$/i)?.[1]?.toLowerCase(); const idx = letter ? letter.charCodeAt(0) - 97 : q.opts.findIndex((o: string) => o.toLowerCase() === (q.ans || '').toLowerCase()); return { stem: q.stem, opts: q.opts as string[], correctIdx: idx >= 0 && idx < q.opts.length ? idx : -1 }; });
}
const questionsIn = (text: string) => (text.match(/[^.?!\n]+\?/g) || []).map(s => s.trim().replace(/^(?:\d+[.)]|[-*•])\s*/, '')).filter(s => s.split(/\s+/).length >= 3);
function boardFrom(text: string, needs: Needs) {
  const t = text.toLowerCase();
  const type = /mind ?map/.test(t) ? 'mind' : /categor|group them|sort/.test(t) ? 'cat' : /word cloud|cloud/.test(t) ? 'cloud' : /\brank|number(ed)? list/.test(t) ? 'number' : /phrase|word|collocat|vocabular/.test(t) ? 'cloud' : 'bullet';
  const m = text.match(/\b(?:word|verb|noun|adjective|phrase|topic)\s+["“']?([A-Za-z][\w-]*)/i);
  return { type, topic: m ? m[1].toUpperCase() : '', prompt: text.split('\n').join(' ').slice(0, 300), cats: [], starters: [], perms: { add: true, editOwn: true, editOthers: needs.selection === 'none', move: true, del: false, approve: false, subcat: false }, freq: true, merge: true };
}
function pairsIn(text: string) { const out: { id: string; a: string; b: string }[] = []; let n = 0; for (const l of text.split('\n')) { const m = l.trim().match(/^(?:\d+[.)]\s*|[-*•]\s*)?(.{1,60}?)\s+(?:[-–—=]|:)\s+(.{1,120})$/); if (m && !/^(answer|key)$/i.test(m[1])) out.push({ id: 'p' + ++n, a: m[1], b: m[2] }); } return out; }
function titleOf(t: TaskPlan) { const s = t.actions[0].text.split('\n')[0].replace(/[.!?]+$/, ''); return s.length > 60 ? s.slice(0, 57) + '...' : s; }

export function buildConfig(t: TaskPlan, m: MatchResult): TaskConfig {
  const cap = m.capability!, mode = m.variant!.prototypeMode;
  const text = t.actions.map(a => a.text).join('\n');
  const base = { title: titleOf(t), instr: '', level: '', mode };
  let c: any = {}, status: 'complete' | 'needs_content' = 'complete';
  switch (cap.configContract) {
    case 'ac_quiz': {
      const mcq = parseMCQs(text);
      const good = mcq.filter(q => q.correctIdx >= 0);
      c = { qs: good.map((q, i) => ({ id: 'q' + (i + 1), type: 'mc', text: q.stem, pts: 10, expl: '', opts: q.opts.map((o, j) => ({ id: `q${i + 1}o${j + 1}`, t: o })), correct: [`q${i + 1}o${q.correctIdx + 1}`] })) };
      if (!c.qs.length || good.length < mcq.length || !mcq.length) status = 'needs_content';
      const out = { ...base, c, set: { mode: 'speed', timer: 20, fb: 'teacher', lb: true } };
      return { capabilityId: cap.id, family: cap.family, format: cap.format!, mode, config: out, contentStatus: status };
    }
    case 'interview': { const q = questionsIn(text); c = { setA: q.map((t2, i) => ({ id: 'i' + (i + 1), t: t2 })), setB: [], recip: true, same: true, notes: true }; if (!q.length) status = 'needs_content'; break; }
    case 'questionnaire': { const q = questionsIn(text); c = { qs: q.map((t2, i) => ({ id: 'n' + (i + 1), text: t2, type: 'text' })) }; if (!q.length) status = 'needs_content'; break; }
    case 'fsw': { const q = questionsIn(text); c = { missions: q.map((t2, i) => ({ id: 'm' + (i + 1), text: t2, ask: t2 })) }; if (!q.length) status = 'needs_content'; break; }
    case 'board': c = boardFrom(text, t.needs); break;
    case 'mpairs': case 'memory': { const p = pairsIn(text); c = { pairs: p }; if (p.length < 2) status = 'needs_content'; break; }
    default: c = {}; status = 'needs_content'; // infogap, roleplay, domino, sbuild, sortit, unknown future formats: teacher must supply private content
  }
  return { capabilityId: cap.id, family: cap.family, format: cap.format || '', mode, config: { ...base, c }, contentStatus: status };
}
const STUDENT: Record<string, string> = { quiz: 'Answer each question. Choose the best option.', interview: 'Ask and answer the questions with your partner.', questionnaire: 'Ask the questions and note the answers.', fsw: 'Walk around and find someone who matches each mission.', board: 'Add your ideas to the shared board.', infogap: 'Ask your partner questions to find the missing information.', roleplay: 'Act out the situation with your role card.', sentence_production: 'Say or write your sentence.', match: 'Match each item with its pair.' };

export function stagesAndTrace(source: string, steps: SourceStep[], tasks: TaskPlan[], matches: MatchResult[], runtime: Runtime) {
  const stages: Stage[] = [], gaps: CapabilityGap[] = [], trace: Trace[] = [];
  tasks.forEach((t, i) => {
    const m = matches.find(x => x.taskId === t.id)!, text = t.actions.map(a => a.text).join('\n');
    const interactive = t.needs.kind !== 'teacher_led' && t.needs.kind !== 'unknown';
    let task: TaskConfig | null = null, type = t.stageType, gap = interactive ? m.gap : undefined;
    if (interactive && m.capability) task = buildConfig(t, m);
    if (interactive && gap) { gaps.push(gap); type = t.optional ? 'optional_extension' : 'teacher_led'; }
    const mins = parseMinutes(text) ?? MIN[type] ?? 5;
    const stage: Stage = { id: 'ST' + (i + 1), order: i + 1, type, title: titleOf(t), optional: t.optional, sourceStepIds: t.stepIds, teacherInstructions: text + (gap ? `\n[Teacher-led fallback: no supported activity. ${gap.reason}]` : ''), studentInstructions: task ? STUDENT[t.needs.kind] || 'Follow the teacher.' : 'Follow the teacher.', minutes: mins, task, interaction: t.needs, completion: task ? 'task_finished_or_timer' : 'teacher_moves_on' };
    stages.push(stage);
    t.actions.forEach((a, j) => {
      const decision = gap ? 'unsupported' : t.optional ? 'optional_extension' : !interactive ? 'teacher_led' : j === 0 ? 'separate_task' : 'included_in_task';
      trace.push({ stepId: a.stepId, text: a.text, meaning: `${a.needs.kind} / ${a.needs.participation}`, destination: stage.id, decision,
        explanation: gap ? `No supported capability: ${gap.reason}. Kept as a teacher-led stage so the step is not lost.` : decision === 'included_in_task' ? `Merged into stage ${stage.id} (${stage.title}) because it belongs to the same interaction.` : decision === 'teacher_led' ? 'Teacher action; no student task needed.' : decision === 'optional_extension' ? 'Marked optional in the source.' : `Mapped to ${task?.capabilityId} (${task?.mode}).` });
    });
  });
  return { stages, gaps, trace };
}
export function buildLesson(source: string, steps: SourceStep[], actions: AtomicAction[], reg: Registry, runtime: Runtime, generator: Lesson['generator'], title?: string): Lesson {
  const tasks = planTasks(actions), matches = tasks.map(t => matchTask(t, reg, runtime));
  const { stages, gaps, trace } = stagesAndTrace(source, steps, tasks, matches, runtime);
  return { schemaVersion: 1, title: title || (steps[0]?.text.slice(0, 50) ?? 'Untitled lesson'), sourceText: source, sourceSteps: steps, objectives: [], targetLanguage: [], stages, traceability: trace, gaps, registryVersion: reg.registryVersion, generationVersion: GENERATION_VERSION, generator };
}
export { validateConfig };

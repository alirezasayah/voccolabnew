// Deterministic classroom simulation. Each result is labelled 'executed' (real engine code from src/engine was run) or
// 'contract' (only the configuration was checked). Scenario names are this baseline's own interpretation:
// A normal class, B odd number / absent learner, C wrong and blank answers, D teacher selection + completion.
import { Lesson, Registry, SimResult } from './types';
import { gradeAnswer, hasAnswer, planGroups, pickRandom, afterPick } from '../engine';
import { validateConfig } from './contracts';
const seeded = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
export function simulate(l: Lesson, reg: Registry): SimResult[] {
  const out: SimResult[] = [], cap = (id: string) => reg.capabilities.find(c => c.id === id);
  for (const st of l.stages) {
    if (!st.task) continue; const t = st.task, c = cap(t.capabilityId);
    const R = (scenario: string, kind: 'executed' | 'contract', passed: boolean, detail: string) => out.push({ scenario, stageId: st.id, kind, passed, detail });
    if (t.contentStatus === 'needs_content') { R('A', 'contract', false, 'content missing: teacher must supply it before this task can run'); continue; }
    const v = validateConfig(c?.configContract, t.config);
    R('A', 'contract', !v.length, v.length ? v.join('; ') : 'configuration satisfies the contract');
    if (t.mode === 'pair' || t.mode === 'group') {
      const mk = (n: number) => Array.from({ length: n }, (_, i) => 'L' + i), pm = { assign: 'auto' as const, random: false, by: 'size' as const, size: 3 };
      for (const [sc, n] of [['A', 8], ['B', 7]] as const) {
        const ids = mk(n), g = planGroups(ids, { mode: t.mode as any, pm: { pair: pm, group: pm } });
        const flat = g.flat(), ok = flat.length === n && new Set(flat).size === n && g.every(x => x.length > 0);
        R(sc, 'executed', ok, `planGroups(${n} learners, ${t.mode}) -> ${g.map(x => x.length).join('+')}; everyone placed exactly once: ${ok}`);
      }
    }
    if (t.format === 'quiz' && t.config.c?.qs) {
      let all = true, wrongOk = true, blank = true;
      for (const q of t.config.c.qs) {
        const key = q.type === 'tf' ? q.tf : q.type === 'sa' ? q.accepted?.[0] : q.correct?.[0];
        all = all && gradeAnswer(q, key).ok;
        const wrong = q.type === 'tf' ? !q.tf : q.type === 'sa' ? 'zzzzqq' : q.opts?.find((o: any) => !q.correct.includes(o.id))?.id;
        wrongOk = wrongOk && !gradeAnswer(q, wrong).ok; blank = blank && !hasAnswer(q, '');
      }
      R('A', 'executed', all, 'gradeAnswer accepts the answer key of every question');
      R('C', 'executed', wrongOk && blank, 'gradeAnswer rejects a wrong answer and treats a blank answer as no answer');
    }
    const sel = st.interaction?.selection;
    if (sel === 'random') {
      const learners = Array.from({ length: 5 }, (_, i) => ({ id: 'L' + i })), rng = seeded(7); let h: string[] = [], cur: string | null = null; const seen: string[] = []; let ok = true;
      for (let i = 0; i < 5; i++) { const p = pickRandom({ learners, history: h, current: cur, participations: {}, answeredThisQuestion: [], skippedThisQuestion: [], round: false, multiAnswer: true, requireAll: true }, rng); if (!p || p === cur || seen.includes(p)) ok = false; if (p) { seen.push(p); h = afterPick(h, p, learners); cur = p; } }
      R('D', 'executed', ok, `pickRandom over 5 learners: ${seen.join(',')} (no repeats while others wait)`);
    }
    R('D', 'contract', st.completion.length > 0 && st.minutes > 0, `completion rule "${st.completion}", ${st.minutes} min`);
  }
  return out;
}

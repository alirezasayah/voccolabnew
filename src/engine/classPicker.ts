// Whole-class random picker. Rules (from the Whole-Class brief): only present learners, no repeat while others are waiting,
// prefer learners who have not taken part when "everyone must take part" is on, never the same learner twice in a row,
// skipped learners are excluded for the current question, a question round asks each learner once per question.
export interface PickState {
  learners: { id: string; away?: boolean }[];
  history: string[];                 // learners already picked in the current cycle
  current: string | null;            // currently selected learner
  participations: Record<string, number>;
  answeredThisQuestion: string[];
  skippedThisQuestion: string[];
  round: boolean;                    // question-round format
  multiAnswer: boolean;              // may several learners answer the same question?
  requireAll: boolean;
}
export function pickPool(s: PickState): string[] {
  if (!s.multiAnswer && !s.round && s.answeredThisQuestion.length) return [];
  let pool = s.learners.filter(l => !l.away && !s.skippedThisQuestion.includes(l.id)).map(l => l.id);
  if (s.round) pool = pool.filter(id => !s.answeredThisQuestion.includes(id));
  else { const f = pool.filter(id => !s.history.includes(id)); if (f.length) pool = f; }
  if (s.requireAll) { const n0 = pool.filter(id => !(s.participations[id] > 0)); if (n0.length) pool = n0; }
  if (s.current && pool.length > 1) pool = pool.filter(id => id !== s.current);
  return pool;
}
export function pickRandom(s: PickState, rng: () => number = Math.random): string | null {
  const pool = pickPool(s);
  return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
}
export function afterPick(history: string[], picked: string, learners: { id: string; away?: boolean }[]): string[] {
  const h = [...history, picked];
  return learners.filter(l => !l.away).every(l => h.includes(l.id)) ? [picked] : h;
}

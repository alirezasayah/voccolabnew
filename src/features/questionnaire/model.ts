// Questionnaire content model (same shape as the prototype: c.resp, c.qs[{id,text,type,opts}]) plus pure helpers.
// Validation that matters (answer types, respondent limit) is enforced by the database function survey_save_row.
export type QType = 'text' | 'yesno' | 'choice' | 'multi' | 'number';
export interface QQuestion { id: string; text: string; type: QType; opts: string }
export interface QuestionnaireContent { resp: number; auto: boolean; rowPts?: number; donePts?: number; qs: QQuestion[] }
export interface QuestionnaireDoc { title: string; instr: string; level?: string; mode: 'class'; set: Record<string, unknown>; pm: Record<string, unknown>; cap: Record<string, unknown>; c: QuestionnaireContent }
export type Answer = string | string[];
export interface SurveyRow { id: string; surveyor_id: string; respondent_id: string; respondent_name: string; answers: Record<string, Answer> }
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
export const TYPE_LABEL: Record<QType, string> = { text: 'Short text', yesno: 'Yes / No', choice: 'One choice', multi: 'Several choices', number: 'Number' };
export const blankQuestion = (): QQuestion => ({ id: uid('n'), text: '', type: 'text', opts: '' });
export const blankQuestionnaire = (): QuestionnaireDoc => ({ title: '', instr: 'Ask your classmates the same questions and record what they say.', mode: 'class', set: {}, pm: {}, cap: {}, c: { resp: 3, auto: false, rowPts: 0, donePts: 0, qs: [blankQuestion()] } });
export const optionList = (opts: string) => opts.split(',').map(x => x.trim()).filter(Boolean);
/** Same rules as the prototype editor. */
export function questionnaireIssues(c: QuestionnaireContent): string[] {
  const r: string[] = [];
  if (!c.qs.length) r.push('Add at least one question');
  if (c.qs.length > 20) r.push('Maximum 20 questions');
  if (!(c.resp >= 1 && c.resp <= 10)) r.push('Respondents must be between 1 and 10');
  if (!(Number.isInteger(c.rowPts ?? 0) && (c.rowPts ?? 0) >= 0 && (c.rowPts ?? 0) <= 20)) r.push('Points per interview must be a whole number from 0 to 20');
  if (!(Number.isInteger(c.donePts ?? 0) && (c.donePts ?? 0) >= 0 && (c.donePts ?? 0) <= 50)) r.push('Finishing bonus must be a whole number from 0 to 50');
  c.qs.forEach((q, i) => { if (!q.text.trim()) r.push(`Question ${i + 1}: text is required`); if ((q.type === 'choice' || q.type === 'multi') && optionList(q.opts).length < 2) r.push(`Question ${i + 1}: add at least two choices`); });
  return r;
}
/** Is a single answer acceptable? (client-side hint only; the database decides.) */
export function answerOk(q: QQuestion, a: Answer | undefined): boolean {
  if (a === undefined) return false;
  if (q.type === 'multi') return Array.isArray(a) && a.length > 0 && a.every(x => optionList(q.opts).includes(x));
  if (typeof a !== 'string') return false;
  if (q.type === 'yesno') return a === 'yes' || a === 'no';
  if (q.type === 'choice') return optionList(q.opts).includes(a);
  if (q.type === 'number') return /^-?\d{1,12}(\.\d{1,6})?$/.test(a);
  return a.trim().length > 0 && a.length <= 300;
}
export const rowComplete = (c: QuestionnaireContent, row: Pick<SurveyRow, 'answers'>) => c.qs.every(q => answerOk(q, row.answers[q.id]));
export interface QSummary { q: QQuestion; answered: number; counts: { label: string; n: number }[]; average?: number; samples: string[] }
/** Class summary for the teacher: counts for choice-type questions, average for numbers, a few answers for text. */
export function summarise(c: QuestionnaireContent, rows: Pick<SurveyRow, 'answers'>[]): QSummary[] {
  return c.qs.map(q => {
    const vals = rows.map(r => r.answers[q.id]).filter(a => a !== undefined && answerOk(q, a)) as Answer[];
    const tally = new Map<string, number>();
    const labels = q.type === 'yesno' ? ['yes', 'no'] : q.type === 'choice' || q.type === 'multi' ? optionList(q.opts) : [];
    labels.forEach(l => tally.set(l, 0));
    if (labels.length) vals.forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => tally.set(x, (tally.get(x) ?? 0) + 1)));
    const nums = q.type === 'number' ? vals.map(Number) : [];
    return { q, answered: vals.length, counts: [...tally].map(([label, n]) => ({ label, n })), average: nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100 : undefined, samples: q.type === 'text' ? (vals as string[]).slice(0, 8) : [] };
  });
}

/** What the database function survey_results returns (no names, ever). Learners get `visible: false` until the teacher shows the results. */
export interface ResultQuestion { id: string; text: string; type: QType; n: number; data: Record<string, number> | string[] | { min: number; max: number; avg: number } | null }
export interface SurveyResults { visible: boolean; done: number; total: number; questions?: ResultQuestion[] }
/** Bars for a choice-type result, in the teacher's option order (unused options show 0). */
export function resultBars(q: QQuestion, r: ResultQuestion): { label: string; n: number; pct: number }[] {
  const d = (r.data && !Array.isArray(r.data) ? r.data : {}) as Record<string, number>;
  const labels = q.type === 'yesno' ? ['yes', 'no'] : optionList(q.opts);
  const total = labels.reduce((s, l) => s + (d[l] ?? 0), 0) || 1;
  return labels.map(l => ({ label: l, n: d[l] ?? 0, pct: Math.round(((d[l] ?? 0) / total) * 100) }));
}

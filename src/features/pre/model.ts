// Instruction cards shown before an activity (the prototype's "Before the activity" phase).
// Cards are built automatically from the activity unless the teacher writes their own.
export interface PreCard { id: string; title: string; text: string }
export interface PreInst { on: boolean; ctl: 'teacher' | 'learner'; explain: string; todo: string; extra: string; duration: string; work: '' | 'individual' | 'pair' | 'group'; cards?: PreCard[] }
export interface PreDoc { inst: PreInst }
export const blankPre = (): PreDoc => ({ inst: { on: false, ctl: 'teacher', explain: '', todo: '', extra: '', duration: '', work: '', cards: undefined } });
export const preOf = (d: { pre?: Partial<PreDoc> }): PreDoc => ({ inst: { ...blankPre().inst, ...(d.pre?.inst ?? {}) } });

/** The parts of an activity the automatic cards read. Anything may be missing. */
export interface CardSource {
  title?: string; instr?: string; level?: string; fam?: string; fmt?: string; mode?: string;
  pre?: Partial<PreDoc>; set?: { mode?: string; timer?: number }; pm?: Record<string, { note?: string } | undefined>;
  c?: Record<string, unknown> & { qs?: { type: string }[] };
}
const TYPE_LINE: Record<string, string> = { mc: 'Choose the correct answer.', ms: 'Select all the correct answers.', tf: 'Choose True or False.', sa: 'Type your answer.', sc: 'Complete the sentence.' };
const WORK: Record<string, string> = { individual: 'Work on your own', pair: 'Work with a partner', group: 'Work in a small group' };
const n = (v: unknown) => Number(v) || 0;
const plural = (k: number, w: string) => k + ' ' + w + (k === 1 ? '' : 's');
const filled = (a: unknown) => (Array.isArray(a) ? a : []).filter((x: any) => String(x?.t ?? x?.text ?? '').trim()).length;

export function defaultCards(a: CardSource): PreCard[] {
  const p = preOf(a).inst; const out: PreCard[] = []; let i = 0; const id = () => 'd' + i++;
  const c = (a.c ?? {}) as any; const fmt = a.fmt ?? (a.fam === 'answer_check' || a.fam === 'ac' ? 'quiz' : '');
  out.push({ id: id(), title: a.title ?? '', text: p.explain || a.instr || '' });
  const L: string[] = []; if (p.todo) L.push(p.todo);
  if (fmt === 'quiz') {
    const qs = c.qs ?? []; L.push(plural(qs.length, 'question'));
    const timer = n(a.set?.timer), sm = a.set?.mode ?? 'speed';
    if ((a.mode ?? 'solo') === 'solo') { if (sm !== 'free' && timer > 0) L.push(timer + ' seconds per question'); L.push(({ speed: 'Be first with the correct answer!', first3: 'The first 3 correct answers score!', timed: 'Get the highest score!', free: 'Learn at your own pace.' } as Record<string, string>)[sm] ?? ''); }
    else { if (timer > 0) L.push(timer + ' seconds per question'); L.push('Your teacher leads. Listen and join in.'); }
  } else if (fmt === 'interview') L.push(filled(c.setA) + ' questions');
  else if (fmt === 'questionnaire') L.push(plural(n(c.resp), 'classmate') + ' · ' + (c.qs?.length ?? 0) + ' questions');
  else if (fmt === 'fsw') L.push((c.missions?.length ?? 0) + ' missions');
  else if (fmt === 'board') L.push('One shared board for the whole class');
  else if (fmt === 'roleplay' && n(c.timer) > 0) L.push(c.timer + ' minutes');
  else if (n(c.time) > 0) L.push(c.time + ' minutes');
  if (p.duration) L.push(p.duration);
  const w = p.work ? WORK[p.work] : fmt === 'quiz' ? '' : ['interview', 'infogap', 'roleplay'].includes(fmt) ? 'Work with a partner' : fmt === 'board' ? 'Build it together as a class' : 'Talk to your classmates';
  if (w) L.push(w);
  out.push({ id: id(), title: 'What to do', text: L.filter(Boolean).join('\n') });
  if (fmt === 'quiz' && (c.qs?.length ?? 0)) out.push({ id: id(), title: 'Question types', text: [...new Set((c.qs as { type: string }[]).map(q => q.type))].map(t => TYPE_LINE[t]).join('\n') });
  if (p.extra.trim()) out.push({ id: id(), title: 'Good to know', text: p.extra });
  return out;
}

/** Cards for the mode: partner, group or the teacher's own note for this mode. */
export function modeCards(a: CardSource): PreCard[] {
  const m = a.mode ?? 'solo'; const note = a.pm?.[m]?.note ? '\n' + a.pm[m]!.note : '';
  if (m === 'pair') return [{ id: 'mp', title: 'Your partner', text: 'You will work with {partner}.' + note }];
  if (m === 'group') return [{ id: 'mg', title: 'Your group', text: 'You are in {group}.\nYour group: {partner}.' + note }];
  return a.pm?.[m]?.note ? [{ id: 'mn', title: m === 'class' ? 'Class activity' : 'Working alone', text: a.pm[m]!.note! }] : [];
}
export const instCards = (a: CardSource): PreCard[] => { const p = preOf(a).inst; return (p.cards?.length ? p.cards : defaultCards(a)).concat(modeCards(a)); };

/** {partner}, {group} and {name} become the learner's own partner, group and name. */
export function tok(t: string, v: { name?: string; partner?: string; group?: string }): string {
  return String(t ?? '').replace(/\{partner\}/g, v.partner || 'your partner').replace(/\{group\}/g, v.group || 'your group').replace(/\{name\}/g, v.name || 'you');
}
export function preIssues(a: CardSource): string[] {
  const r: string[] = []; const cs = preOf(a).inst.cards;
  if (Array.isArray(cs)) cs.forEach((c, i) => { if (!c.title.trim() && !c.text.trim()) r.push('Instruction card ' + (i + 1) + ' is empty'); });
  return r;
}

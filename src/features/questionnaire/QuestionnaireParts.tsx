import { useCallback, useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import type { MyState, Participant } from '../../lib/types';
import { answerOk, optionList, rowComplete, summarise, type Answer, type QQuestion, type QuestionnaireContent, type SurveyRow } from './model';

const msg = (e: unknown) => ERROR_TEXT[(e as Error).message] ?? (e as Error).message;

function Field({ q, value, onChange }: { q: QQuestion; value: Answer | undefined; onChange: (v: Answer | undefined) => void }) {
  const id = 'f-' + q.id;
  if (q.type === 'yesno' || q.type === 'choice') {
    const opts = q.type === 'yesno' ? ['yes', 'no'] : optionList(q.opts);
    return <div className="row" role="radiogroup" aria-label={q.text}>{opts.map(o => <button key={o} className={value === o ? 'pri' : ''} aria-pressed={value === o} onClick={() => onChange(o)}>{o === 'yes' ? 'Yes' : o === 'no' ? 'No' : o}</button>)}</div>;
  }
  if (q.type === 'multi') {
    const cur = Array.isArray(value) ? value : [];
    return <div className="row">{optionList(q.opts).map(o => <label key={o} className="check"><input type="checkbox" checked={cur.includes(o)} onChange={e => { const n = e.target.checked ? [...cur, o] : cur.filter(x => x !== o); onChange(n.length ? n : undefined); }} />{o}</label>)}</div>;
  }
  return <input id={id} aria-label={q.text} inputMode={q.type === 'number' ? 'decimal' : undefined} maxLength={300} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value === '' ? undefined : e.target.value)} />;
}

/** Learner: pick a classmate, record their answers, repeat until the teacher's number of respondents is reached. */
export function QuestionnairePlay({ sid, st }: { sid: string; st: MyState }) {
  const c = st.session.snapshot.c as unknown as QuestionnaireContent;
  const me = st.participant.id;
  const [rows, setRows] = useState<SurveyRow[]>([]); const [people, setPeople] = useState<Participant[]>([]);
  const [target, setTarget] = useState<string>(''); const [draft, setDraft] = useState<Record<string, Answer>>({}); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { const [r, p] = await Promise.all([api.listSurvey(sid), api.listParticipants(sid)]); setRows(r); setPeople(p.filter(x => x.status === 'joined' && x.id !== me)); } catch (e) { setErr(msg(e)); } }, [sid, me]);
  useEffect(() => { void load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  const need = Math.min(c.resp, 10), done = rows.filter(r => rowComplete(c, r)).length, free = people.filter(p => !rows.some(r => r.respondent_id === p.id));
  const target_ = people.find(p => p.id === target);
  const ready = c.qs.every(q => answerOk(q, draft[q.id]));
  async function save() {
    setBusy(true); setErr(null);
    try { await api.surveySave(sid, target, draft); setTarget(''); setDraft({}); await load(); } catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  }
  if (done >= need) return <section className="card center" data-cc="qn-done"><h2>Survey finished</h2><p>You recorded answers from {done} classmate{done === 1 ? '' : 's'}. Wait for your teacher.</p></section>;
  return (
    <section className="card" data-cc="qn-play">
      <h2>Survey: {done} of {need} classmates done</h2>
      <p className="mu">{st.session.snapshot.instr}</p>
      {err && <div className="err" role="alert">{err}</div>}
      {!target ? <>
        {free.length === 0 ? <p className="note">No other classmate is available yet. Wait for more learners to join.</p> : <>
          <h3>Who are you asking?</h3>
          <div className="row">{free.map(p => <button key={p.id} onClick={() => { setTarget(p.id); setDraft({}); }}>{p.display_name}</button>)}</div></>}
        {rows.length > 0 && <><h3>Saved</h3><ul>{rows.map(r => <li key={r.id}>{r.respondent_name} {rowComplete(c, r) ? '✓' : '(unfinished)'}</li>)}</ul></>}
      </> : <>
        <h3>Asking {target_?.display_name}</h3>
        {c.qs.map((q, i) => <div key={q.id} className="qa"><b>{i + 1}. {q.text}</b><Field q={q} value={draft[q.id]} onChange={v => setDraft(d => { const n = { ...d }; if (v === undefined) delete n[q.id]; else n[q.id] = v; return n; })} /></div>)}
        <div className="row"><button className="ghost" onClick={() => setTarget('')}>Back</button><button className="pri" disabled={busy || !ready} onClick={() => void save()}>Save answers</button></div></>}
    </section>);
}

/** Teacher: progress per learner and the class summary. Raw rows are visible to the teacher only. */
export function QuestionnaireLive({ sid, content, joined }: { sid: string; content: QuestionnaireContent; joined: Participant[] }) {
  const [rows, setRows] = useState<SurveyRow[]>([]); const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => { try { setRows(await api.listSurvey(sid)); } catch (e) { setErr(msg(e)); } }, [sid]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const finished = joined.filter(p => rows.filter(r => r.surveyor_id === p.id && rowComplete(content, r)).length >= content.resp).length;
  const complete = rows.filter(r => rowComplete(content, r));
  const sum = summarise(content, complete);
  return (
    <section className="card" data-cc="qn-live">
      <h2>Questionnaire results</h2>
      {err && <div className="err">{err}</div>}
      <p>{finished} of {joined.length} learners have finished ({complete.length} completed interviews).</p>
      {sum.map(s => (
        <div key={s.q.id} className="qa"><b>{s.q.text}</b> <span className="mu">{s.answered} answer{s.answered === 1 ? '' : 's'}</span>
          {s.counts.length > 0 && <ul>{s.counts.map(x => <li key={x.label}>{x.label}: {x.n}</li>)}</ul>}
          {s.average !== undefined && <p>Average: {s.average}</p>}
          {s.samples.length > 0 && <p className="mu">{s.samples.join(' · ')}</p>}</div>))}
    </section>);
}

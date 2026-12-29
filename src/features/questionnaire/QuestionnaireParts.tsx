import { useCallback, useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import type { MyState, Participant } from '../../lib/types';
import { answerOk, optionList, resultBars, rowComplete, summarise, type Answer, type QQuestion, type QuestionnaireContent, type SurveyResults, type SurveyRow } from './model';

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

/** Class results for learners: shown only after the teacher shows them (or when everyone has finished and auto is on). No names. */
export function QuestionnaireResults({ sid, content }: { sid: string; content: QuestionnaireContent }) {
  const [r, setR] = useState<SurveyResults | null>(null);
  useEffect(() => { let on = true; const f = () => api.surveyResults(sid).then(x => { if (on) setR(x); }).catch(() => undefined); void f(); const t = setInterval(f, 5000); return () => { on = false; clearInterval(t); }; }, [sid]);
  if (!r) return null;
  if (!r.visible) return <p className="mu" data-cc="qn-wait">{r.done} of {r.total} classmates have finished. Class results appear when your teacher shows them.</p>;
  return (
    <section className="card" data-cc="qn-results"><h2>Class results</h2>
      {(r.questions ?? []).map(rq => { const q = content.qs.find(x => x.id === rq.id); if (!q) return null; return (
        <div key={rq.id} className="qa"><b>{q.text}</b> <span className="mu">{rq.n} answer{rq.n === 1 ? '' : 's'}</span>
          {(q.type === 'yesno' || q.type === 'choice' || q.type === 'multi') && <ul style={{ listStyle: 'none', padding: 0 }}>{resultBars(q, rq).map(b => <li key={b.label}><span style={{ display: 'inline-block', minWidth: 90 }}>{b.label}</span><span aria-hidden style={{ display: 'inline-block', height: 10, width: Math.max(2, b.pct * 1.5), background: '#813FFF', borderRadius: 5, marginRight: 6 }} />{b.n}</li>)}</ul>}
          {q.type === 'number' && rq.data && !Array.isArray(rq.data) && 'avg' in rq.data && <p>Average {rq.data.avg} (from {rq.data.min} to {rq.data.max})</p>}
          {q.type === 'text' && Array.isArray(rq.data) && <p className="mu">{rq.data.slice(0, 12).join(' · ')}</p>}</div>); })}
    </section>);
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
  if (done >= need) return <section className="card center" data-cc="qn-done"><h2>Survey finished</h2><p>You recorded answers from {done} classmate{done === 1 ? '' : 's'}.{(c.rowPts ?? 0) + (c.donePts ?? 0) > 0 ? ' Your points are on the leaderboard.' : ''}</p><QuestionnaireResults sid={sid} content={c} /></section>;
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
  const [rows, setRows] = useState<SurveyRow[]>([]); const [err, setErr] = useState<string | null>(null); const [shown, setShown] = useState(false);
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
      <div className="row"><button className="pri" disabled={shown} onClick={() => { setErr(null); api.setRuntime(sid, { qn_revealed: true }).then(() => setShown(true)).catch(e => setErr(msg(e))); }}>{shown ? 'Results are shown to learners' : 'Show results to learners'}</button>{content.auto && <span className="mu">Also shown automatically when everyone has finished.</span>}</div>
      {sum.map(s => (
        <div key={s.q.id} className="qa"><b>{s.q.text}</b> <span className="mu">{s.answered} answer{s.answered === 1 ? '' : 's'}</span>
          {s.counts.length > 0 && <ul>{s.counts.map(x => <li key={x.label}>{x.label}: {x.n}</li>)}</ul>}
          {s.average !== undefined && <p>Average: {s.average}</p>}
          {s.samples.length > 0 && <p className="mu">{s.samples.join(' · ')}</p>}</div>))}
    </section>);
}

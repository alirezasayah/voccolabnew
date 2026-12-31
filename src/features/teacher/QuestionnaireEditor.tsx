import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { blankQuestion, blankQuestionnaire, questionnaireIssues, TYPE_LABEL, type QType, type QuestionnaireDoc } from '../questionnaire/model';
import { LevelSelect } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function QuestionnaireEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<QuestionnaireDoc | null>(id === 'new' ? blankQuestionnaire() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as QuestionnaireDoc); }).catch(e => setErr((e as Error).message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (f: (d: QuestionnaireDoc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = questionnaireIssues(doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'exchange_interview', 'questionnaire', doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav('/teacher/questionnaire/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Exchange &amp; Interview: questionnaire</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label>Classmates each learner surveys (1–10)<input type="number" min={1} max={10} value={doc.c.resp} onChange={e => upd(d => { d.c.resp = Math.max(1, Math.min(10, +e.target.value || 1)); })} style={{ width: 80 }} /></label>
        <label>Points for each classmate interviewed (0–20)<input type="number" min={0} max={20} value={doc.c.rowPts ?? 0} onChange={e => upd(d => { d.c.rowPts = Math.max(0, Math.min(20, Math.round(+e.target.value || 0))); })} style={{ width: 80 }} /></label>
        <label>Bonus for finishing all interviews (0–50)<input type="number" min={0} max={50} value={doc.c.donePts ?? 0} onChange={e => upd(d => { d.c.donePts = Math.max(0, Math.min(50, Math.round(+e.target.value || 0))); })} style={{ width: 80 }} /></label>
        <label className="check"><input type="checkbox" checked={doc.c.auto} onChange={e => upd(d => { d.c.auto = e.target.checked; })} />Show class results to learners automatically when everyone has finished</label>
        <p className="mu">Learners speak in your external meeting, pick a classmate and record the answers here. VOCCO Lab does not record or listen. Results never show names. You always see them first and choose when learners see them. Points are for doing the interviews, not for any particular answer.</p>
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      <section className="card"><h2>Questions (max 20)</h2>
        {doc.c.qs.map((q, i) => (
          <div key={q.id} className="card">
            <div className="row"><input className="grow" aria-label={`Question ${i + 1}`} value={q.text} maxLength={300} placeholder="Question" onChange={e => upd(d => { d.c.qs[i].text = e.target.value; })} />
              <select aria-label={`Answer type ${i + 1}`} value={q.type} onChange={e => upd(d => { d.c.qs[i].type = e.target.value as QType; })}>{(Object.keys(TYPE_LABEL) as QType[]).map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select>
              <button className="ghost" disabled={doc.c.qs.length === 1} onClick={() => upd(d => { d.c.qs.splice(i, 1); })}>Delete</button></div>
            {(q.type === 'choice' || q.type === 'multi') && <input aria-label={`Choices ${i + 1}`} value={q.opts} placeholder="Choices separated by commas, e.g. Bus, Car, Walk" onChange={e => upd(d => { d.c.qs[i].opts = e.target.value; })} />}
          </div>))}
        <button disabled={doc.c.qs.length >= 20} onClick={() => upd(d => { d.c.qs.push(blankQuestion()); })}>Add question</button>
      </section>
      <PreEditor doc={{ ...(doc as any), fam: 'exchange_interview', fmt: 'questionnaire' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>);
}

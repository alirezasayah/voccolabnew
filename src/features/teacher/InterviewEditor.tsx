import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { blankInterview, interviewIssues, uid, type InterviewDoc, type Item } from '../interview/model';
import { LevelSelect, PairingSection } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function InterviewEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<InterviewDoc | null>(id === 'new' ? blankInterview() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as InterviewDoc); }).catch(e => setErr(e.message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (f: (d: InterviewDoc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = interviewIssues(doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'exchange_interview', 'interview', doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav('/teacher/interview/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const list = (key: 'setA' | 'setB', label: string) => (
    <section className="card">
      <h2>{label}</h2>
      {doc.c[key].map((it: Item, i: number) => (
        <div className="row" key={it.id}>
          <input className="grow" aria-label={`${label} question ${i + 1}`} value={it.t} maxLength={300} placeholder="Question" onChange={e => upd(d => { d.c[key][i].t = e.target.value; })} />
          <button className="ghost" disabled={key === 'setA' && doc.c.setA.length === 1} onClick={() => upd(d => { d.c[key].splice(i, 1); })}>Delete</button>
        </div>))}
      <button onClick={() => upd(d => { d.c[key].push({ id: uid('i'), t: '' }); })}>Add question</button>
    </section>);
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Exchange &amp; Interview: pair interview</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label className="check"><input type="checkbox" checked={doc.c.recip} onChange={e => upd(d => { d.c.recip = e.target.checked; })} />Partners swap roles (both ask and answer)</label>
        {doc.c.recip && <label className="check"><input type="checkbox" checked={doc.c.same} onChange={e => upd(d => { d.c.same = e.target.checked; })} />Both partners use the same questions</label>}
        <label className="check"><input type="checkbox" checked={doc.c.notes} onChange={e => upd(d => { d.c.notes = e.target.checked; })} />Remind learners to note their partner's answers</label>
        <p className="mu">Learners speak in your external meeting. VOCCO Lab pairs them and shows each one their questions. It does not record or listen.</p>
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      {list('setA', doc.c.recip && !doc.c.same ? 'Questions for Partner A' : 'Questions')}
      {doc.c.recip && !doc.c.same && list('setB', 'Questions for Partner B')}
      <PairingSection doc={doc as any} upd={upd as never} what="Interviews" />
      <PreEditor doc={{ ...(doc as any), fam: 'exchange_interview', fmt: 'interview' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { blankFsw, blankMission, fswIssues, type FswDoc } from '../fsw/model';
import { LevelSelect } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function FswEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<FswDoc | null>(id === 'new' ? blankFsw() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as FswDoc); }).catch(e => setErr((e as Error).message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (f: (d: FswDoc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = fswIssues(doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'exchange_interview', 'fsw', doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav('/teacher/fsw/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Exchange &amp; Interview: Find Someone Who</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label>Confirmation<select value={doc.c.confirm} onChange={e => upd(d => { d.c.confirm = e.target.value as 'self' | 'respondent'; })}><option value="respondent">Classmate confirms on their phone</option><option value="self">Learner records it (self-reported)</option></select></label>
        <label>Reuse<select value={doc.c.reuse} onChange={e => upd(d => { d.c.reuse = e.target.value as 'diff' | 'any'; })}><option value="diff">Different person for each mission</option><option value="any">Same person allowed</option></select></label>
        <p className="mu">Learners mingle in your external meeting. VOCCO Lab only records who matches each statement. It does not record or listen.</p>
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      <section className="card"><h2>Missions (max 30)</h2>
        {doc.c.missions.map((m, i) => (
          <div className="row" key={m.id}>
            <span className="num">{i + 1}</span>
            <input className="grow" aria-label={`Mission ${i + 1}`} value={m.text} maxLength={200} placeholder="…has a pet" onChange={e => upd(d => { d.c.missions[i].text = e.target.value; })} />
            <input className="grow" aria-label={`Suggested question ${i + 1}`} value={m.ask} maxLength={200} placeholder="Suggested question" onChange={e => upd(d => { d.c.missions[i].ask = e.target.value; })} />
            <button className="ghost" disabled={doc.c.missions.length === 1} onClick={() => upd(d => { d.c.missions.splice(i, 1); })}>Delete</button>
          </div>))}
        <button disabled={doc.c.missions.length >= 30} onClick={() => upd(d => { d.c.missions.push(blankMission()); })}>Add mission</button>
      </section>
      <PreEditor doc={{ ...(doc as any), fam: 'exchange_interview', fmt: 'fsw' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>);
}

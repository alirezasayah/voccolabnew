import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { blankField, blankInfogap, infogapIssues, type InfogapDoc } from '../infogap/model';
import { LevelSelect, PairingSection } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function InfogapEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<InfogapDoc | null>(id === 'new' ? blankInfogap() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as InfogapDoc); }).catch(e => setErr((e as Error).message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (f: (d: InfogapDoc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = infogapIssues(doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'exchange_interview', 'infogap', doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav('/teacher/infogap/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const c = doc.c;
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Exchange &amp; Interview: information gap</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label>Shared task<textarea rows={2} value={c.task} placeholder="What must the pair complete together?" onChange={e => upd(d => { d.c.task = e.target.value; })} /></label>
        <div className="row"><label className="grow">Role A name<input value={c.rA} maxLength={40} onChange={e => upd(d => { d.c.rA = e.target.value; })} /></label><label className="grow">Role B name<input value={c.rB} maxLength={40} onChange={e => upd(d => { d.c.rB = e.target.value; })} /></label></div>
        <label>Helpful expressions (optional)<textarea rows={2} value={c.expr} placeholder="What is your …?" onChange={e => upd(d => { d.c.expr = e.target.value; })} /></label>
        <label>Attempts before the answers are shown (0 = unlimited)<input type="number" min={0} max={10} value={c.maxTries} style={{ width: 90 }} onChange={e => upd(d => { d.c.maxTries = Math.max(0, Math.min(10, +e.target.value || 0)); })} /></label>
        <p className="mu">Learners speak in your external meeting. Each partner sees only the fields they own and must ask the other for the rest. Correct answers are kept on the server and are never sent to the other partner's phone.</p>
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      <section className="card"><h2>Information fields</h2>
        {c.fields.map((f, i) => (
          <div key={f.id} className="card">
            <div className="row">
              <input className="grow" aria-label={`Field ${i + 1} label`} value={f.label} maxLength={60} placeholder="Label, e.g. City" onChange={e => upd(d => { d.c.fields[i].label = e.target.value; })} />
              <input className="grow" aria-label={`Field ${i + 1} correct answer`} value={f.value} maxLength={120} placeholder="Correct answer" onChange={e => upd(d => { d.c.fields[i].value = e.target.value; })} />
              <select aria-label={`Field ${i + 1} owner`} value={f.owner} onChange={e => upd(d => { d.c.fields[i].owner = e.target.value as 'A' | 'B'; })}><option value="A">Owner A</option><option value="B">Owner B</option></select>
              <button className="ghost" disabled={c.fields.length <= 2} onClick={() => upd(d => { d.c.fields.splice(i, 1); })}>Delete</button></div>
            <div className="row"><input className="grow" aria-label={`Field ${i + 1} other accepted answers`} value={f.alts} placeholder="Other accepted answers, separated by |" onChange={e => upd(d => { d.c.fields[i].alts = e.target.value; })} />
              <label className="check"><input type="checkbox" checked={f.cs} onChange={e => upd(d => { d.c.fields[i].cs = e.target.checked; })} />Case sensitive</label></div>
          </div>))}
        <div className="row"><button disabled={c.fields.length >= 20} onClick={() => upd(d => { d.c.fields.push(blankField('A')); })}>Add field</button></div>
        <p className="note">{c.fields.some(f => f.owner === 'A') && c.fields.some(f => f.owner === 'B') ? 'Both roles hold information the other needs.' : 'Give each role at least one field.'}</p>
      </section>
      <PairingSection doc={doc as any} upd={upd as never} what="Information gap" />
      <PreEditor doc={{ ...(doc as any), fam: 'exchange_interview', fmt: 'infogap' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>);
}

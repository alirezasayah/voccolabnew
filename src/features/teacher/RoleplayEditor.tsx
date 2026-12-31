import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { blankEval, blankRoleplay, roleplayIssues, uid, type RoleplayDoc } from '../roleplay/model';
import { LevelSelect, PairingSection } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function RoleplayEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<RoleplayDoc | null>(id === 'new' ? blankRoleplay() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as RoleplayDoc); }).catch(e => setErr((e as Error).message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (f: (d: RoleplayDoc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = roleplayIssues(doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'exchange_interview', 'roleplay', doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav('/teacher/roleplay/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const c = doc.c;
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Exchange &amp; Interview: role-play</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label>Setting<textarea rows={2} value={c.scenario} placeholder="Where are we and what is happening?" onChange={e => upd(d => { d.c.scenario = e.target.value; })} /></label>
        <label>Shared task<textarea rows={2} value={c.objective} placeholder="What must the pair achieve together?" onChange={e => upd(d => { d.c.objective = e.target.value; })} /></label>
        <div className="row"><label>Scene timer (minutes, 0 = none)<input type="number" min={0} max={120} value={c.timer} style={{ width: 90 }} onChange={e => upd(d => { d.c.timer = Math.max(0, Math.min(120, +e.target.value || 0)); })} /></label>
          <label className="check"><input type="checkbox" checked={c.reflect} onChange={e => upd(d => { d.c.reflect = e.target.checked; })} />Ask learners for a short reflection at the end</label></div>
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      {c.roles.map((r, i) => (
        <section className="card" key={i}><h2>Role {i === 0 ? 'A' : 'B'}</h2>
          <label>Role name<input value={r.name} maxLength={40} onChange={e => upd(d => { d.c.roles[i].name = e.target.value; })} /></label>
          <label>Goal<textarea rows={2} value={r.goal} onChange={e => upd(d => { d.c.roles[i].goal = e.target.value; })} /></label>
          <label>Private information (only this role sees it)<textarea rows={2} value={r.priv} onChange={e => upd(d => { d.c.roles[i].priv = e.target.value; })} /></label>
          <label>Useful expressions (one per line)<textarea rows={3} value={r.expr} onChange={e => upd(d => { d.c.roles[i].expr = e.target.value; })} /></label>
        </section>))}
      <section className="card"><h2>Stages</h2>
        {c.stages.map((s, i) => (
          <div className="row" key={s.id}><span className="num">{i + 1}</span><input className="grow" aria-label={`Stage ${i + 1}`} value={s.prompt} maxLength={300} placeholder="What should learners do in this step?" onChange={e => upd(d => { d.c.stages[i].prompt = e.target.value; })} />
            <button className="ghost" disabled={c.stages.length === 1} onClick={() => upd(d => { d.c.stages.splice(i, 1); })}>Delete</button></div>))}
        <button disabled={c.stages.length >= 20} onClick={() => upd(d => { d.c.stages.push({ id: uid('s'), prompt: '' }); })}>Add stage</button>
        <p className="mu">Each partner sees only their own role card. The other role's goal, private information and expressions are never sent to their phone. VOCCO Lab does not record or listen.</p>
      </section>
      <section className="card"><h2>Evaluation (optional)</h2>
        <p className="mu">Feedback only. Evaluation never changes points. Only you see who rated whom.</p>
        {(() => { const ev = c.eval ?? blankEval(); const set = (f: (x: NonNullable<typeof c.eval>) => void) => upd(d => { d.c.eval = d.c.eval ?? blankEval(); f(d.c.eval); }); return <>
          <label className="check"><input type="checkbox" checked={ev.self.on} onChange={e => set(x => { x.self.on = e.target.checked; })} />Learners rate themselves</label>
          {ev.self.on && <label>Self rating scale<select value={ev.self.scale} onChange={e => set(x => { x.self.scale = +e.target.value as 3 | 5; })}><option value={3}>3 steps</option><option value={5}>5 steps</option></select></label>}
          <label className="check"><input type="checkbox" checked={ev.peer.on} onChange={e => set(x => { x.peer.on = e.target.checked; })} />Learners rate their partner</label>
          {ev.peer.on && <>
            {ev.peer.criteria.map((cr, i) => <div className="row" key={i}><input className="grow" aria-label={`Criterion ${i + 1}`} value={cr} maxLength={80} onChange={e => set(x => { x.peer.criteria[i] = e.target.value; })} /><button className="ghost" disabled={ev.peer.criteria.length <= 1} onClick={() => set(x => { x.peer.criteria.splice(i, 1); })}>Delete</button></div>)}
            <button disabled={ev.peer.criteria.length >= 5} onClick={() => set(x => { x.peer.criteria.push(''); })}>Add criterion</button>
            <label>Partner rating scale<select value={ev.peer.scale} onChange={e => set(x => { x.peer.scale = +e.target.value as 3 | 5; })}><option value={3}>3 steps</option><option value={5}>5 steps</option></select></label>
            <label>Written comment<select value={ev.peer.comment} onChange={e => set(x => { x.peer.comment = e.target.value as 'off' | 'optional' | 'required'; })}><option value="off">None</option><option value="optional">Optional</option><option value="required">Required</option></select></label></>}
          <label className="check"><input type="checkbox" checked={ev.teacher.on} onChange={e => set(x => { x.teacher.on = e.target.checked; })} />I rate finished role-plays (meets / partly / not yet)</label></>; })()}
      </section>
      <PairingSection doc={doc as any} upd={upd as never} what="Role-play" />
      <PreEditor doc={{ ...(doc as any), fam: 'exchange_interview', fmt: 'roleplay' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>);
}

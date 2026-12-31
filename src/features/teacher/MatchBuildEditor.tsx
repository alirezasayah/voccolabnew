import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { autoChunks, blankCat, blankMb, blankPair, mbIssues, MB_FORMATS, REL, uid, type MbDoc, type MbFormat } from '../matchbuild/model';
import { LevelSelect } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function MatchBuildEditor() {
  const { format, id } = useParams(); const nav = useNavigate(); const f = format as MbFormat;
  const known = MB_FORMATS.find(x => x.id === f);
  const [doc, setDoc] = useState<MbDoc | null>(id === 'new' && known ? blankMb(f) : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as MbDoc); }).catch(e => setErr((e as Error).message));
  }, [id]);
  if (!known) return <main className="wrap"><div className="err">Unknown Match &amp; Build format.</div><Link to="/teacher">Back</Link></main>;
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (fn: (d: MbDoc) => void) => setDoc(d => { const n = structuredClone(d!); fn(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = mbIssues(f, doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'match_build', f, doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav(`/teacher/mb/${f}/${r.activity_id}`, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const c = doc.c; const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, +v || 0));
  const rows = (f === 'domino' ? c.cards : c.pairs) ?? []; const key = f === 'domino' ? 'cards' : 'pairs';
  const labels: [string, string] = f === 'domino' ? ['Tile left', 'Tile right'] : f === 'memory' ? ['Card A', 'Card B'] : ['Left', 'Right'];
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Match &amp; Build: {known.name}</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <p className="mu">{known.blurb}</p>
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label>Play<select value={doc.mode} onChange={e => upd(d => { d.mode = e.target.value as 'solo' | 'group'; })}><option value="solo">Each learner on their own board</option><option value="group">Teams share one board</option></select></label>
        {f === 'mpairs' && <label>Relationship<select value={c.rel} onChange={e => upd(d => { d.c.rel = e.target.value; })}>{REL.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      {(f === 'mpairs' || f === 'domino' || f === 'memory') && (
        <section className="card"><h2>{f === 'domino' ? 'Tiles, in the correct order' : 'Pairs'}</h2>
          {f === 'domino' && <p className="mu">Write the tiles in the order the chain should be built. Learners see them shuffled.</p>}
          {rows.map((p, i) => (
            <div className="row" key={p.id}><span className="num">{i + 1}</span>
              <input className="grow" aria-label={`${labels[0]} ${i + 1}`} placeholder={labels[0]} value={p.a.t} maxLength={80} onChange={e => upd(d => { (d.c as any)[key][i].a.t = e.target.value; })} />
              <input className="grow" aria-label={`${labels[1]} ${i + 1}`} placeholder={labels[1]} value={p.b.t} maxLength={80} onChange={e => upd(d => { (d.c as any)[key][i].b.t = e.target.value; })} />
              <button className="ghost" disabled={rows.length <= 2} onClick={() => upd(d => { (d.c as any)[key].splice(i, 1); })}>Delete</button></div>))}
          <button disabled={rows.length >= (f === 'mpairs' ? 20 : 12)} onClick={() => upd(d => { (d.c as any)[key].push(blankPair()); })}>Add {f === 'domino' ? 'tile' : 'pair'}</button>
          {f === 'memory' && <label>Pairs to use per learner (0 = all)<input type="number" min={0} max={12} value={c.use ?? 0} style={{ width: 90 }} onChange={e => upd(d => { d.c.use = num(e.target.value, 0, 12); })} /></label>}
          <p className="mu">Text only for now. Pictures on cards are not available yet.</p>
        </section>)}
      {f === 'sbuild' && (
        <section className="card"><h2>Sentences</h2>
          {(c.items ?? []).map((s, i) => (
            <div key={s.id} className="card inner"><div className="row"><span className="num">{i + 1}</span>
              <input className="grow" aria-label={`Sentence ${i + 1}`} placeholder="The full sentence" value={s.text} maxLength={200} onChange={e => upd(d => { const it = d.c.items![i]; it.text = e.target.value; if (!it.custom) it.chunks = autoChunks(e.target.value); })} />
              <button className="ghost" disabled={(c.items ?? []).length <= 1} onClick={() => upd(d => { d.c.items!.splice(i, 1); })}>Delete</button></div>
              <label>Chunks, separated by |<input value={s.chunks} onChange={e => upd(d => { d.c.items![i].chunks = e.target.value; d.c.items![i].custom = true; })} /></label></div>))}
          <button disabled={(c.items ?? []).length >= 15} onClick={() => upd(d => { d.c.items!.push({ id: uid('s'), text: '', chunks: '', custom: false }); })}>Add sentence</button>
          <label className="check"><input type="checkbox" checked={c.shufChunks !== false} onChange={e => upd(d => { d.c.shufChunks = e.target.checked; })} />Shuffle the chunks</label>
        </section>)}
      {f === 'sortit' && (
        <section className="card"><h2>Categories</h2>
          {(c.cats ?? []).map((k, i) => (
            <div key={k.id} className="card inner"><div className="row"><input className="grow" aria-label={`Category ${i + 1}`} placeholder="Category name" value={k.name} maxLength={40} onChange={e => upd(d => { d.c.cats![i].name = e.target.value; })} />
              <button className="ghost" disabled={(c.cats ?? []).length <= 2} onClick={() => upd(d => { d.c.cats!.splice(i, 1); })}>Delete</button></div>
              {k.items.map((x, j) => <div className="row" key={x.id}><input className="grow" aria-label={`Item ${j + 1} of category ${i + 1}`} placeholder="Item" value={x.t} maxLength={60} onChange={e => upd(d => { d.c.cats![i].items[j].t = e.target.value; })} />
                <button className="ghost" disabled={k.items.length <= 1} onClick={() => upd(d => { d.c.cats![i].items.splice(j, 1); })}>×</button></div>)}
              <button onClick={() => upd(d => { d.c.cats![i].items.push({ id: uid('i'), t: '', img: '' }); })}>Add item</button></div>))}
          <button disabled={(c.cats ?? []).length >= 6} onClick={() => upd(d => { d.c.cats!.push(blankCat()); })}>Add category</button>
        </section>)}
      <section className="card"><h2>Rules</h2>
        <div className="row">
          <label>Time limit (minutes, 0 = none)<input type="number" min={0} max={120} value={c.time} style={{ width: 90 }} onChange={e => upd(d => { d.c.time = num(e.target.value, 0, 120); })} /></label>
          <label>Tries (0 = unlimited)<input type="number" min={0} max={50} value={c.tries} style={{ width: 90 }} onChange={e => upd(d => { d.c.tries = num(e.target.value, 0, 50); })} /></label>
          <label>Points per item<input type="number" min={1} max={100} value={c.pts} style={{ width: 90 }} onChange={e => upd(d => { d.c.pts = num(e.target.value, 1, 100) || 1; })} /></label></div>
        <label>Hints<select value={c.diff} onChange={e => upd(d => { d.c.diff = e.target.value as 'easy' | 'normal' | 'challenging'; })}><option value="easy">Easy: mistakes are marked</option><option value="normal">Normal: tells how many are wrong</option><option value="challenging">Challenging: no detail</option></select></label>
        {f !== 'sbuild' && <label className="check"><input type="checkbox" checked={c.shuffle} onChange={e => upd(d => { d.c.shuffle = e.target.checked; })} />Shuffle the order for each learner</label>}
        {f === 'sbuild' && <label className="check"><input type="checkbox" checked={c.reveal} onChange={e => upd(d => { d.c.reveal = e.target.checked; })} />Show the answer when a sentence runs out of tries</label>}
        <p className="mu">Full points on the first try, half after a mistake. With a time limit, finishing early earns a small bonus. The correct answers never reach the learners' phones.</p>
      </section>
      <PreEditor doc={{ ...(doc as any), fam: 'match_build', fmt: f }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>);
}

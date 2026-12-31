import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { blankBoard, boardIssues, uid, type BoardDoc, type BoardType } from '../board/model';
import { LevelSelect } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

export function BoardEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<BoardDoc | null>(id === 'new' ? blankBoard() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as BoardDoc); }).catch(e => setErr(e.message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const upd = (f: (d: BoardDoc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    const local = boardIssues(doc!.c);
    if (ready && local.length) { setIssues(local); setBusy(false); return; }
    try {
      const r = await api.saveActivity(aid, 'exchange_interview', 'board', doc, ready);
      if (!r.saved) { setIssues([...r.issues, ...local]); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (local.length ? ' Not ready yet: ' + local.join('; ') : ''));
      if (id === 'new') nav('/teacher/board/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const perm = (k: 'add' | 'editOwn' | 'editOthers' | 'move' | 'del' | 'approve', label: string) => <label className="check"><input type="checkbox" checked={doc.c.perms[k]} onChange={e => upd(d => { d.c.perms[k] = e.target.checked; })} />{label}</label>;
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Exchange &amp; Interview: collaborative board</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <label>Board type<select value={doc.c.type} onChange={e => upd(d => { d.c.type = e.target.value as BoardType; })}><option value="cat">Categorized board</option><option value="list">List</option><option value="cloud">Word cloud</option><option value="mind">Mind map</option></select></label>
        <label>Topic<input value={doc.c.topic} maxLength={160} onChange={e => upd(d => { d.c.topic = e.target.value; })} /></label>
        <label>Prompt (optional)<input value={doc.c.prompt} maxLength={300} onChange={e => upd(d => { d.c.prompt = e.target.value; })} /></label>
        {doc.c.type === 'cloud' && <label className="check"><input type="checkbox" checked={doc.c.freq} onChange={e => upd(d => { d.c.freq = e.target.checked; })} />Show how many times a word was added</label>}
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      {doc.c.type === 'cat' && <section className="card"><h2>Categories</h2>
        {doc.c.cats.map((c, i) => <div className="row" key={c.id}><input className="grow" aria-label={`Category ${i + 1}`} value={c.t} maxLength={60} onChange={e => upd(d => { d.c.cats[i].t = e.target.value; })} /><button className="ghost" disabled={doc.c.cats.length <= 2} onClick={() => upd(d => { d.c.cats.splice(i, 1); })}>Delete</button></div>)}
        <button disabled={doc.c.cats.length >= 6} onClick={() => upd(d => { d.c.cats.push({ id: uid('c'), t: '' }); })}>Add category</button></section>}
      <section className="card"><h2>What learners may do</h2>
        {perm('add', 'Add ideas')}{perm('editOwn', 'Edit their own ideas')}{perm('editOthers', 'Edit ideas from others')}{perm('del', 'Delete their own ideas')}{doc.c.type === 'cat' && perm('move', 'Move their own ideas between categories')}{doc.c.type === 'mind' && perm('move', 'Move their own ideas to another branch')}{perm('approve', 'Ideas appear only after I approve them')}
        <p className="mu">You can always delete any idea and lock the whole board during the session.</p></section>
      <PreEditor doc={{ ...(doc as any), fam: 'exchange_interview', fmt: 'board' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert">{issues.map(i => <div key={i}>{i}</div>)}</div>}
      {saved && <div className="note" role="status">{saved}</div>}
      <div className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save as Ready</button></div>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { BoardItem } from '../../lib/types';
import { cloudWords, type BoardContent } from './model';
import { branchIds, buildTree, layout, outline } from './mindmap';

/** One board component for both roles. The database decides what each person may do (add, edit own, delete, locked). */
export function BoardView({ sid, content, role, me, names, locked, onError }: { sid: string; content: BoardContent; role: 'teacher' | 'learner'; me?: string; names: Record<string, string>; locked: boolean; onError: (m: string) => void }) {
  const [items, setItems] = useState<BoardItem[]>([]);
  const [text, setText] = useState(''); const [cat, setCat] = useState<string>(content.cats.find(c => c.t.trim())?.id ?? '');
  const [sel, setSel] = useState<string | null>(null); const [copied, setCopied] = useState(false); const [sent, setSent] = useState(false); const [editing, setEditing] = useState<string | null>(null); const [draft, setDraft] = useState('');
  const load = () => api.listBoard(sid).then(setItems).catch(e => onError(e.message));
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [sid]);
  const act = async (f: () => Promise<unknown>) => { try { await f(); await load(); } catch (e) { const m = (e as Error).message; onError(m.includes('board_locked') ? 'The board is locked.' : m.includes('not_allowed') ? 'That is turned off for this board.' : m); } };
  const canAdd = role === 'teacher' || (content.perms.add && !locked);
  const mine = (i: BoardItem) => !!me && i.author_id === me;
  const canEdit = (i: BoardItem) => role === 'teacher' || (!locked && ((mine(i) && content.perms.editOwn) || content.perms.editOthers));
  const canDel = (i: BoardItem) => role === 'teacher' || (!locked && mine(i) && content.perms.del);
  const card = (i: BoardItem) => (
    <li key={i.id} className="card" style={{ margin: '6px 0', padding: 10 }}>
      {editing === i.id
        ? <div className="row"><input className="grow" value={draft} maxLength={300} onChange={e => setDraft(e.target.value)} /><button className="pri" onClick={() => act(async () => { await api.boardEdit(i.id, draft); setEditing(null); })}>Save</button><button className="ghost" onClick={() => setEditing(null)}>Cancel</button></div>
        : <div className="row"><span className="grow">{!i.approved && <span className="badge">waiting for approval</span>} {i.body}{i.author_id && <span className="mu"> · {mine(i) ? 'you' : names[i.author_id] ?? ''}</span>}</span>
          {role === 'teacher' && !i.approved && <button className="pri" onClick={() => act(() => api.boardApprove(i.id, true))}>Approve</button>}
          {content.type === 'cat' && (role === 'teacher' || (mine(i) && content.perms.move && !locked)) && <select aria-label="Move to category" value={i.category ?? ''} onChange={e => act(() => api.boardMove(i.id, e.target.value || null))}>{content.cats.filter(c => c.t.trim()).map(c => <option key={c.id} value={c.id}>{c.t}</option>)}</select>}
          {canEdit(i) && <button className="ghost" onClick={() => { setEditing(i.id); setDraft(i.body); }}>Edit</button>}
          {canDel(i) && <button className="ghost" onClick={() => act(() => api.boardDelete(i.id))}>Delete</button>}</div>}
    </li>);
  return (
    <section className="card" data-cc="board">
      <h2>{content.topic}</h2>{content.prompt && <p className="mu">{content.prompt}</p>}
      {locked && <p className="note" role="status">The board is locked{role === 'learner' ? '. You can read it, not change it.' : '.'}</p>}
      {sent && <p className="note" role="status">Your idea was sent to your teacher. It will appear when approved.</p>}
      {canAdd && (
        <form className="row" onSubmit={e => { e.preventDefault(); const b = text.trim(); if (!b) return; void act(async () => { await api.boardAdd(sid, b, content.type === 'cat' ? cat || null : null, content.type === 'mind' ? sel : null); setText(''); setSent(role === 'learner' && content.perms.approve); }); }}>
          <input className="grow" aria-label="Your idea" value={text} maxLength={300} placeholder={content.type === 'mind' ? (sel ? 'Add a branch to the selected idea' : 'Add an idea to the topic') : 'Your idea'} onChange={e => setText(e.target.value)} />
          {content.type === 'cat' && <select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}>{content.cats.filter(c => c.t.trim()).map(c => <option key={c.id} value={c.id}>{c.t}</option>)}</select>}
          <button className="pri" disabled={!text.trim()}>Add</button>
        </form>)}
      {content.type === 'cat' && <div className="row" style={{ alignItems: 'flex-start' }}>{content.cats.filter(c => c.t.trim()).map(c => (
        <div key={c.id} className="grow" style={{ minWidth: 200 }}><h3>{c.t}</h3><ul className="list" style={{ listStyle: 'none', padding: 0 }}>{items.filter(i => i.category === c.id).map(card)}</ul></div>))}</div>}
      {content.type === 'list' && <ol style={{ paddingLeft: 20 }}>{items.map(i => <li key={i.id}>{i.body}{canDel(i) && <> <button className="ghost" onClick={() => act(() => api.boardDelete(i.id))}>Delete</button></>}</li>)}</ol>}
      {content.type === 'cloud' && <p className="row" data-cc="cloud">{cloudWords(items).map(w => <span key={w.text} style={{ fontSize: 14 + Math.min(w.count, 8) * 5, fontWeight: 700, margin: '2px 6px' }}>{w.text}{content.freq && w.count > 1 && <sup className="mu"> {w.count}</sup>}</span>)}</p>}
      {content.type === 'mind' && (() => {
        const tree = buildTree(items); const nodes = layout(tree); const R = Math.max(1, ...nodes.map(n => n.depth)) * 120 + 90;
        const sn = items.find(i => i.id === sel); const parentChoices = sn ? items.filter(i => !branchIds(items, sn.id).has(i.id)) : [];
        const text = outline(content.topic, tree);
        return (<div data-cc="mind">
          <div style={{ overflow: 'auto', maxWidth: '100%' }}>
            <svg role="img" aria-label={`Mind map of ${content.topic}`} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} style={{ width: '100%', minWidth: 320, maxHeight: 520 }}>
              {nodes.map(n => <line key={'l' + n.id} x1={n.px} y1={n.py} x2={n.x} y2={n.y} stroke="#B99AFF" strokeWidth={2} />)}
              <g onClick={() => setSel(null)} style={{ cursor: 'pointer' }}><circle r={46} fill={sel === null ? '#813FFF' : '#35136F'} /><text textAnchor="middle" dominantBaseline="middle" fill="#fff" fontWeight={700} fontSize={14}>{content.topic.length > 18 ? content.topic.slice(0, 17) + '…' : content.topic}</text></g>
              {nodes.map(n => <g key={n.id} onClick={() => setSel(n.id)} style={{ cursor: 'pointer' }} role="button" aria-label={`Idea ${n.body}`}>
                <rect x={n.x - 52} y={n.y - 16} width={104} height={32} rx={16} fill={sel === n.id ? '#813FFF' : '#F8F7FC'} stroke="#813FFF" strokeWidth={sel === n.id ? 3 : 1.5} opacity={n.approved ? 1 : 0.5} />
                <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill={sel === n.id ? '#fff' : '#171321'}>{n.body.length > 15 ? n.body.slice(0, 14) + '…' : n.body}</text></g>)}
            </svg></div>
          <p className="mu">{sn ? <>Selected: <b>{sn.body}</b>. New ideas attach to it. <button className="ghost" onClick={() => setSel(null)}>Back to the topic</button></> : 'Tap an idea to add a branch to it. New ideas attach to the topic.'}</p>
          {sn && (role === 'teacher' || (mine(sn) && content.perms.move && !locked)) && <label>Move this idea (and its branch) under<select value={sn.parent_id ?? ''} onChange={e => act(() => api.boardSetParent(sn.id, e.target.value || null))}><option value="">The topic</option>{parentChoices.map(i => <option key={i.id} value={i.id}>{i.body}</option>)}</select></label>}
          {sn && <ul className="list" style={{ listStyle: 'none', padding: 0 }}>{card(sn)}</ul>}
          <div className="row"><button className="ghost" onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => onError('Copy is not available here. Select the outline below.')); }}>{copied ? 'Copied' : 'Copy outline'}</button></div>
          <details><summary>Outline</summary><pre style={{ whiteSpace: 'pre-wrap' }}>{text}</pre></details>
        </div>);
      })()}
      {items.length === 0 && <p className="mu">No ideas yet.</p>}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { BoardItem } from '../../lib/types';
import { cloudWords, type BoardContent } from './model';

/** One board component for both roles. The database decides what each person may do (add, edit own, delete, locked). */
export function BoardView({ sid, content, role, me, names, locked, onError }: { sid: string; content: BoardContent; role: 'teacher' | 'learner'; me?: string; names: Record<string, string>; locked: boolean; onError: (m: string) => void }) {
  const [items, setItems] = useState<BoardItem[]>([]);
  const [text, setText] = useState(''); const [cat, setCat] = useState<string>(content.cats.find(c => c.t.trim())?.id ?? '');
  const [sent, setSent] = useState(false); const [editing, setEditing] = useState<string | null>(null); const [draft, setDraft] = useState('');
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
        <form className="row" onSubmit={e => { e.preventDefault(); const b = text.trim(); if (!b) return; void act(async () => { await api.boardAdd(sid, b, content.type === 'cat' ? cat || null : null); setText(''); setSent(role === 'learner' && content.perms.approve); }); }}>
          <input className="grow" aria-label="Your idea" value={text} maxLength={300} placeholder="Your idea" onChange={e => setText(e.target.value)} />
          {content.type === 'cat' && <select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}>{content.cats.filter(c => c.t.trim()).map(c => <option key={c.id} value={c.id}>{c.t}</option>)}</select>}
          <button className="pri" disabled={!text.trim()}>Add</button>
        </form>)}
      {content.type === 'cat' && <div className="row" style={{ alignItems: 'flex-start' }}>{content.cats.filter(c => c.t.trim()).map(c => (
        <div key={c.id} className="grow" style={{ minWidth: 200 }}><h3>{c.t}</h3><ul className="list" style={{ listStyle: 'none', padding: 0 }}>{items.filter(i => i.category === c.id).map(card)}</ul></div>))}</div>}
      {content.type === 'list' && <ol style={{ paddingLeft: 20 }}>{items.map(i => <li key={i.id}>{i.body}{canDel(i) && <> <button className="ghost" onClick={() => act(() => api.boardDelete(i.id))}>Delete</button></>}</li>)}</ol>}
      {content.type === 'cloud' && <p className="row" data-cc="cloud">{cloudWords(items).map(w => <span key={w.text} style={{ fontSize: 14 + Math.min(w.count, 8) * 5, fontWeight: 700, margin: '2px 6px' }}>{w.text}{content.freq && w.count > 1 && <sup className="mu"> {w.count}</sup>}</span>)}</p>}
      {items.length === 0 && <p className="mu">No ideas yet.</p>}
    </section>
  );
}

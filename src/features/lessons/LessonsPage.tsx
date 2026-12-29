import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import type { LessonRow } from '../../lib/types';
import { AUDIT_LABEL } from './paths';

export function LessonsPage() {
  const nav = useNavigate(); const [rows, setRows] = useState<LessonRow[] | null>(null); const [err, setErr] = useState<string | null>(null); const [confirm, setConfirm] = useState<string | null>(null);
  const load = () => api.listLessons().then(setRows).catch(e => setErr((e as Error).message));
  useEffect(() => { void load(); }, []);
  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); await load(); } catch (e) { setErr((e as Error).message); } };
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Lesson planner</h1><Link to="/teacher/lessons/new"><button className="pri">New lesson</button></Link></header>
      <p className="mu">Paste a lesson plan. The planner splits it into steps, matches each step to an activity this app can run, and checks the result. It never invents answers or hidden content: where something is missing it tells you. Nothing here uses AI yet; the matching is rule-based.</p>
      {err && <div className="err">{err}</div>}
      {rows === null ? <p>Loading…</p> : rows.length === 0 ? <section className="card"><p>No lessons yet. Create one from a lesson plan you already have.</p></section> : (
        <table><thead><tr><th>Lesson</th><th>Status</th><th>Check</th><th>Version</th><th /></tr></thead><tbody>
          {rows.map(r => (
            <tr key={r.id}><td><Link to={`/teacher/lessons/${r.id}`}>{r.title}</Link></td><td>{r.status === 'approved' ? 'Approved' : 'Draft'}</td><td>{AUDIT_LABEL[r.audit_status] ?? r.audit_status}</td><td>v{r.version}</td>
              <td className="right"><Link to={`/teacher/lessons/${r.id}`}><button>Open</button></Link> {r.status === 'approved' && <Link to={`/teacher/lessons/${r.id}/run`}><button className="pri">Run</button></Link>} <button onClick={() => act(async () => { const id = await api.duplicateLesson(r.id); nav(`/teacher/lessons/${id}`); })}>Duplicate</button> <button onClick={() => act(() => api.setLessonStatus(r.id, 'archived'))}>Archive</button>
                {confirm === r.id ? <button className="danger" onClick={() => { setConfirm(null); void act(() => api.deleteLesson(r.id)); }}>Really delete</button> : <button onClick={() => setConfirm(r.id)}>Delete</button>}</td></tr>))}
        </tbody></table>)}
    </main>);
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Brand } from '../../app/Brand';
import { api } from '../../lib/api';
import type { LeaderRow } from '../../lib/types';
import { leaderCsv } from './resultsCsv';

type Past = Awaited<ReturnType<typeof api.listPastSessions>>[number];
/** Past sessions and their final ranking. Results are stored by the server; nothing here changes them. */
export function ResultsPage() {
  const [list, setList] = useState<Past[] | null>(null); const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [rows, setRows] = useState<LeaderRow[] | null>(null);
  useEffect(() => { api.listPastSessions().then(setList).catch(e => setErr((e as Error).message)); }, []);
  const show = (id: string) => {
    if (open === id) { setOpen(null); return; }
    setOpen(id); setRows(null); setErr(null);
    api.leaderboard(id).then(r => setRows(r.rows)).catch(e => setErr((e as Error).message));
  };
  const download = (s: Past) => {
    if (!rows) return;
    const url = URL.createObjectURL(new Blob([leaderCsv(rows)], { type: 'text/csv' })); const a = document.createElement('a');
    a.href = url; a.download = (s.title || 'session').replace(/[^A-Za-z0-9 _-]/g, '') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <main className="wrap"><Brand /><div className="row"><h1 className="grow">Results</h1><Link to="/teacher"><button>Back</button></Link></div>
      {err && <div className="err" role="alert">{err}</div>}
      {list === null ? <p>Loading…</p> : list.length === 0 ? <p className="mu">No finished or running sessions yet.</p> :
        <ul className="list" style={{ listStyle: 'none', padding: 0 }}>{list.map(s => (
          <li key={s.id} className="card"><div className="row"><span className="grow"><b>{s.title || 'Untitled'}</b> <span className="mu">{s.family.replace('_', ' & ')} · {s.format} · {new Date(s.created_at).toLocaleString()} · {s.status}{s.is_simulation ? ' · simulation' : ''}</span></span>
            <button onClick={() => show(s.id)} aria-expanded={open === s.id}>{open === s.id ? 'Hide ranking' : 'Show ranking'}</button>{s.status === 'live' && <Link to={'/teacher/session/' + s.id}><button className="pri">Open live</button></Link>}</div>
            {open === s.id && (rows === null ? <p className="mu">Loading…</p> : rows.length === 0 ? <p className="mu">No points were recorded.</p> :
              <><ol>{rows.map(r => <li key={r.participant}>{r.name}: {r.points}</li>)}</ol><button onClick={() => download(s)}>Download CSV</button></>)}</li>))}</ul>}
    </main>);
}

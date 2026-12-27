import { Brand } from '../../app/Brand';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ERROR_TEXT } from '../../lib/api';
import { useAuth } from '../../lib/auth';

export function JoinPage() {
  const { ensureLearner, session, isTeacher, signOut } = useAuth();
  const nav = useNavigate();
  const [code, setCode] = useState(''); const [name, setName] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const m = await ensureLearner(); if (m) throw new Error('Could not start a guest session: ' + m);
      const r = await api.join(code.trim(), name);
      if (!r.ok) setErr(ERROR_TEXT[r.error ?? ''] ?? 'Could not join.'); else nav('/play/' + r.session_id);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (session && isTeacher) return <main className="card" style={{ maxWidth: 420, margin: '48px auto' }}><p>You are signed in as a teacher. Sign out to join as a learner.</p><button onClick={signOut}>Sign out</button></main>;
  return (
    <main className="card join">
      <p><Brand size={36} /></p>
      <h1>Join your class</h1>
      <form onSubmit={submit}>
        <label>Class code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="6 digits" required /></label>
        <label>Your name<input maxLength={20} value={name} onChange={e => setName(e.target.value)} autoComplete="given-name" required /></label>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="pri big" disabled={busy || code.length !== 6 || !name.trim()}>{busy ? 'Joining…' : 'Join'}</button>
      </form>
      <p className="mu">Joining a code never signs you in to your class meeting. Open the meeting link your teacher gave you separately.</p>
      <p className="mu"><Link to="/login" data-cc="teacher-link">Teacher? Sign in</Link></p>
    </main>
  );
}

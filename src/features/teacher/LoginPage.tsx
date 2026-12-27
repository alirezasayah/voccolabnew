import { Brand } from '../../app/Brand';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth';

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null); setInfo(null);
    const m = mode === 'in' ? await signIn(email, password) : await signUp(email, password, name);
    setBusy(false);
    if (m) setErr(m); else if (mode === 'up') setInfo('Account created. If email confirmation is on, check your inbox, then sign in.'); else nav('/teacher');
  }
  return (
    <main className="card" style={{ maxWidth: 420, margin: '48px auto' }}>
      <p><Brand size={36} /></p>
      <h1>Teacher {mode === 'in' ? 'sign in' : 'sign up'}</h1>
      <form onSubmit={submit}>
        {mode === 'up' && <label>Your name<input value={name} onChange={e => setName(e.target.value)} maxLength={80} required /></label>}
        <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required /></label>
        {err && <div className="err" role="alert">{err}</div>}{info && <div className="note">{info}</div>}
        <button className="pri" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      </form>
      <button className="ghost" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Need an account? Sign up' : 'Have an account? Sign in'}</button>
      <p className="mu">Learners do not need an account. They join with a code at <a href="/join">/join</a>.</p>
    </main>
  );
}

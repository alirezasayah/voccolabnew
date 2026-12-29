import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ERROR_TEXT } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Hint, PhoneShell } from './PhoneShell';

/** Two steps, as in the approved phone: class code, then your name. An invitation link (?join=123456) skips the first step. */
export function JoinPage() {
  const { ensureLearner, session, isTeacher, signOut } = useAuth();
  const nav = useNavigate();
  const pre = (new URLSearchParams(location.search).get('join') ?? '').replace(/\D/g, '').slice(0, 6);
  const [code, setCode] = useState(pre); const [step, setStep] = useState<1 | 2>(pre.length === 6 ? 2 : 1);
  const [name, setName] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function join() {
    setErr(null); setBusy(true);
    try {
      const m = await ensureLearner(); if (m) throw new Error('Could not start a guest session: ' + m);
      const r = await api.join(code.trim(), name);
      if (!r.ok) setErr(ERROR_TEXT[r.error ?? ''] ?? 'Could not join.'); else nav('/play/' + r.session_id);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  const dots = (n: number) => <div className="jdots" role="img" aria-label={`Step ${n} of 2`}>{[1, 2].map(i => <i key={i} className={i < n ? 'd' : i === n ? 'c' : ''} />)}</div>;
  if (session && isTeacher) return <PhoneShell title="VOCCO Lab"><div className="wc"><h4>You are signed in as a teacher</h4><div className="mu">Sign out to join as a learner.</div><button className="pb sec" style={{ marginTop: 10 }} onClick={signOut}>Sign out</button></div></PhoneShell>;
  return (
    <PhoneShell title="VOCCO Lab" err={err}
      foot={<>{step === 1
        ? <button className="pb" disabled={code.length !== 6} onClick={() => setStep(2)}>Continue</button>
        : <button className="pb" disabled={busy || !name.trim()} onClick={join}>{busy ? 'Joining…' : 'Continue'}</button>}
        <div style={{ textAlign: 'center', marginTop: 10 }}><Link to="/login" data-cc="teacher-link" style={{ color: '#B99AFF', fontSize: 13 }}>Teacher? Sign in</Link></div></>}>
      {step === 1 ? (
        <div className="jw">{dots(1)}<h1 className="jh">Join a class</h1><p className="jp">Enter the code from your teacher.</p>
          <input className="big" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" aria-label="Class code" placeholder="6-digit code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown={e => { if (e.key === 'Enter' && code.length === 6) setStep(2); }} /></div>
      ) : (
        <div className="jw">{dots(2)}<h1 className="jh">What’s your name?</h1><p className="jp">Your teacher and classmates will see this name.</p>
          <input className="big" maxLength={20} autoComplete="given-name" aria-label="Your name" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && name.trim() && !busy) void join(); }} />
          <div className="jcls">Joining class <b>{code}</b></div>
          <button className="pb sec" style={{ minHeight: 38, fontSize: 13, marginTop: 10 }} onClick={() => setStep(1)}>← Change code</button></div>
      )}
      <Hint>Joining a code never signs you in to your class meeting. Open the meeting link your teacher gave you separately.</Hint>
    </PhoneShell>
  );
}

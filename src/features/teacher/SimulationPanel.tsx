import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import type { Session } from '../../lib/types';
import { DEFAULTS, PRESETS, type Preset, type SimSettings } from '../../sim/engine';
import { Simulation, type SimEvent, type SimState, type SimStats } from '../../sim/runner';
import { supabaseTransport } from '../../sim/supabaseTransport';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const ZERO: SimStats = { joined: 0, answered: 0, correct: 0, points: 0, skipped: 0, late: 0, errors: 0 };

/** Rehearsal with virtual students. They sign in anonymously, join with the class code and answer through the same database
 *  functions as real learners, so every point is graded by the database. Quiz only: no other activity type is simulated yet. */
export function SimulationPanel({ s, joinedReal, run }: { s: Session; joinedReal: number; run: (fn: () => Promise<void>) => Promise<void> }) {
  const [set, setSet] = useState<SimSettings>({ ...DEFAULTS, count: 8 });
  const [state, setState] = useState<SimState>('idle'); const [stats, setStats] = useState<SimStats>(ZERO); const [log, setLog] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null);
  const sim = useRef<Simulation | null>(null); const on = !!s.is_simulation;
  useEffect(() => () => { void sim.current?.stop(); }, []);
  if (s.family !== 'answer_check' || !URL_ || !KEY) return null;
  const upd = (p: Partial<SimSettings>) => setSet(v => ({ ...v, ...p }));
  const sec = (s.settings?.set?.timer as number) || 0, free = s.settings?.set?.mode === 'free';
  const running = state !== 'idle' && state !== 'stopped' && state !== 'finished';
  const say = (m: string) => setLog(l => [m, ...l].slice(0, 12));
  async function start() {
    setErr(null); setStats(ZERO); setLog([]);
    try {
      if (!s.activity_id || s.activity_version == null) throw new Error('This session has no stored activity version.');
      const content = await api.getActivityContent(s.activity_id, s.activity_version);
      const questions = (content.c?.qs ?? []) as any[];
      const sm = new Simulation({ settings: set, questions, timerSec: free ? 0 : sec || 20, free, code: s.join_code, sessionId: s.id, transport: supabaseTransport(URL_!, KEY!),
        host: { getSession: () => api.getSession(s.id) as any, markSimulated: async ids => { await api.markSimulated(s.id, ids); } },
        onEvent: (e: SimEvent) => { if (e.type === 'state') setState(e.state); else if (e.type === 'joined') say(e.student + ' joined'); else if (e.type === 'error') say('Error: ' + e.message); else if (e.type === 'skipped') say(e.student + ' skipped Q' + (e.q + 1) + ' (' + (e.reason === 'too_slow' ? 'too slow' : 'inactive') + ')'); else if (e.type === 'late') say(e.student + ' refused on Q' + (e.q + 1) + ': ' + e.reason); setStats({ ...sm.stats }); } });
      sim.current = sm; void sm.start().then(() => setStats({ ...sm.stats }));
    } catch (e) { setErr((e as Error).message); }
  }
  const lab = (t: string, v: string) => <label className="grow">{t}: <b>{v}</b></label>;
  return (
    <section className="card" data-cc="simulation" style={{ borderLeft: on ? '4px solid var(--coral)' : undefined }}>
      <div className="row"><h2 className="grow">Class rehearsal (virtual students)</h2>{on && <span className="badge" data-cc="sim-banner">SIMULATION MODE</span>}</div>
      {!on && s.status === 'lobby' && <>
        <p className="mu">Practise with virtual students before a real class. Marks this session as a rehearsal: it is kept apart from real results. Only quizzes are supported; other activity types are not simulated.</p>
        {joinedReal > 0 && <p className="err">{joinedReal} real learner(s) already joined. They would be mixed into the rehearsal; use a fresh session instead.</p>}
        <button disabled={joinedReal > 0} onClick={() => run(() => api.setSimulation(s.id, true))}>Make this a rehearsal session</button></>}
      {!on && s.status !== 'lobby' && <p className="mu">A session can only become a rehearsal while it is still in the lobby.</p>}
      {on && <>
        <p className="mu">Virtual students answer through the real database functions. Results from this session are marked as test data and excluded from real reports. Supabase limits anonymous sign-ins per hour, so very large classes may be refused.</p>
        <div className="row"><label>Students <input type="number" min={1} max={30} value={set.count} disabled={running} onChange={e => upd({ count: Math.max(1, Math.min(30, +e.target.value || 1)) })} style={{ width: 70 }} /></label>
          <label>Class level <select value={set.preset} disabled={running} onChange={e => upd({ preset: e.target.value as Preset })}>{Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label} ({Math.round(v.accuracy * 100)}%)</option>)}<option value="custom">Custom</option></select></label></div>
        <div className="row">
          {set.preset === 'custom' && <div className="grow">{lab('Target accuracy', Math.round(set.accuracy * 100) + '%')}<input type="range" min={5} max={100} value={Math.round(set.accuracy * 100)} disabled={running} onChange={e => upd({ accuracy: +e.target.value / 100 })} /></div>}
          <div className="grow">{lab('Average answer time', set.meanSeconds + ' s')}<input type="range" min={2} max={40} value={set.meanSeconds} disabled={running} onChange={e => upd({ meanSeconds: +e.target.value })} /></div>
          <div className="grow">{lab('Participation', Math.round(set.participation * 100) + '%')}<input type="range" min={20} max={100} value={Math.round(set.participation * 100)} disabled={running} onChange={e => upd({ participation: +e.target.value / 100 })} /></div>
          <div className="grow">{lab('Differences between students', Math.round(set.variation * 100) + '%')}<input type="range" min={0} max={100} value={Math.round(set.variation * 100)} disabled={running} onChange={e => upd({ variation: +e.target.value / 100 })} /></div>
          <div className="grow">{lab('Randomness', Math.round(set.randomness * 100) + '%')}<input type="range" min={0} max={100} value={Math.round(set.randomness * 100)} disabled={running} onChange={e => upd({ randomness: +e.target.value / 100 })} /></div></div>
        <div className="row">
          {(state === 'idle' || state === 'stopped' || state === 'finished') && <button className="pri" disabled={s.status === 'ended'} onClick={() => void start()}>Start virtual students</button>}
          {(state === 'joining' || state === 'waiting' || state === 'running') && <button onClick={() => { sim.current?.pause(); }}>Pause</button>}
          {state === 'paused' && <button className="pri" onClick={() => { sim.current?.resume(); }}>Resume</button>}
          {running && <button className="ghost" onClick={() => void sim.current?.stop()}>Stop</button>}
          <span className="badge">{state}</span></div>
        {state === 'waiting' && <p className="mu">Virtual students have joined. Press “Start activity” above, then they answer by themselves.</p>}
        <p className="mu" data-cc="sim-stats">Joined {stats.joined} · answers sent {stats.answered}{free ? ` · correct ${stats.correct} · points ${stats.points}` : ''} · skipped {stats.skipped} · refused/late {stats.late} · errors {stats.errors}{!free ? ' · scores appear in the table below as the database counts them' : ''}</p>
        {err && <div className="err" role="alert">{err}</div>}
        {log.length > 0 && <ul className="mu" style={{ margin: 0, paddingLeft: 18 }}>{log.map((m, i) => <li key={i}>{m}</li>)}</ul>}</>}
    </section>);
}

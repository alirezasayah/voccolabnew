import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, subscribeSession } from '../../lib/api';
import type { LeaderRow, Participant, Reveal, Session } from '../../lib/types';
import { Countdown } from '../shared/Countdown';
import { BoardView } from '../board/BoardView';
import { InterviewLive } from '../interview/InterviewParts';
import { SimulationPanel } from './SimulationPanel';
import { RoleplayLive } from '../roleplay/RoleplayParts';
import { MatchBuildLive } from '../matchbuild/MatchBuildParts';
import type { MbFormat } from '../matchbuild/model';
import { InfogapLive } from '../infogap/InfogapParts';
import { FswLive } from '../fsw/FswParts';
import { QuestionnaireLive } from '../questionnaire/QuestionnaireParts';
import { rememberSession } from './TeacherLayout';
import { PreTeacher } from '../pre/PreParts';
import { Av } from '../learner/PhoneShell';
import { ControlCentre } from './ControlCentre';
import { teacherTimerSound, timerBeep } from '../../lib/sound';

const QTYPE: Record<string, string> = { mc: 'Multiple choice', ms: 'Select all that apply', tf: 'True / False', sa: 'Short answer', sc: 'Sentence completion' };
const FAMILY: Record<string, string> = { answer_check: 'Answer & Check', exchange_interview: 'Exchange & Interview', match_build: 'Match & Build' };
export function LiveSession() {
  const { id = '' } = useParams();
  const [s, setS] = useState<Session | null>(null);
  const [parts, setParts] = useState<Participant[]>([]);
  const [board, setBoard] = useState<LeaderRow[]>([]);
  const [reveals, setReveals] = useState<Reveal[]>([]);
  const [subs, setSubs] = useState<{ participant_id: string; item_id: string; is_correct: boolean | null; method: string | null; points: number }[]>([]);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [target, setTarget] = useState<string | null>(null);
  const deadline = s?.q_state === 'open' ? s.q_deadline : null; const fired = useRef(new Set<string>());
  useEffect(() => {
    if (!deadline) return; const t = setInterval(() => {
      if (!teacherTimerSound()) return; const left = Math.round((Date.parse(deadline) - Date.now()) / 1000);
      for (const m of [10, 5, 0] as const) { const k = deadline + ':' + m; if (left <= m && left > m - 2 && !fired.current.has(k)) { fired.current.add(k); timerBeep(m); } }
    }, 500); return () => clearInterval(t);
  }, [deadline]);
  useEffect(() => { rememberSession(id); }, [id]);
  const refresh = useCallback(async () => {
    try {
      const [ses, p, lb, rv, sb] = await Promise.all([api.getSession(id), api.listParticipants(id), api.leaderboard(id), api.reveals(id), api.submissions(id).catch(() => [])]);
      setS(ses); setParts(p); setBoard(lb.rows); setReveals(rv); setSubs(sb);
    } catch (e) { setErr((e as Error).message); }
  }, [id]);
  useEffect(() => { void refresh(); const off = subscribeSession(id, () => void refresh()); const poll = setInterval(refresh, 4000); return () => { off(); clearInterval(poll); }; }, [id, refresh]);
  async function run(fn: () => Promise<void>) { setBusy(true); setErr(null); try { await fn(); await refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }
  if (!s) return <main className="wrap">{err ? <div className="err">{err}</div> : 'Loading…'}</main>;
  const isQuiz = s.family === 'answer_check'; const qs = isQuiz ? s.snapshot.c.qs : []; const q = qs[s.current_index]; const free = s.settings?.set?.mode === 'free';
  const answered = (qid: string) => reveals.find(r => r.item_id === qid);
  const joined = parts.filter(p => p.status === 'joined');
  const inPre = s.status === 'live' && s.runtime?.stage === 'pre';
  const joinedIds = new Set(joined.map(p => p.id));
  const subOf = (pid: string, qid?: string) => subs.find(x => x.participant_id === pid && x.item_id === qid);
  const correctN = (pid: string) => subs.filter(x => x.participant_id === pid && x.is_correct).length;
  const showPts = !(s.mode === 'class' && s.settings?.pm?.class?.scoring === false);
  return (
    <main className="wrap">
      <div className="hd"><div><h1 style={{ margin: 0 }}>{s.title}</h1><div className="mu">{FAMILY[s.family] ?? s.family} · {({ solo: 'Solo work', pair: 'Pairs', group: 'Groups', class: 'Whole class' } as Record<string, string>)[s.mode] ?? s.mode} · {({ lobby: 'Waiting room', live: 'Live', ended: 'Finished' } as Record<string, string>)[s.status] ?? s.status}{s.locked ? ' · Joining locked' : ''}</div></div><span className="badge n" aria-label="Join code">Join code {s.join_code}</span></div>
      {err && <div className="err" role="alert">{err}</div>}
      {s.status === 'lobby' && <>
        <section className="card"><div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div><div className="mu">Learners join with this code</div><div className="code" aria-label="Join code">{s.join_code}</div><div className="mu">Learners open <b>{location.origin}/join</b> and type it. A code opens VOCCO Lab only, never your meeting.</div></div>
          <div className="row">{s.meeting_url && <a href={s.meeting_url} target="_blank" rel="noopener noreferrer"><button className="nv">Open audio class ↗</button></a>}<button disabled={busy} onClick={() => run(() => api.lockSession(id, !s.locked))}>{s.locked ? 'Unlock joining' : 'Lock joining'}</button></div></div></section>
        <section className="card" data-cc="participants"><h2>Participants ({joined.length}/{s.max_participants})</h2>
          {joined.length ? joined.map(p => <div className="row" style={{ padding: '5px 0' }} key={p.id}><Av name={p.display_name} size={30} /><b className="grow">{p.display_name}</b>{p.is_simulated && <span className="badge n">demo</span>}<span className="stat d">connected</span><button className="sm ghost" disabled={busy} onClick={() => run(() => api.removeParticipant(id, p.id))}>Remove</button></div>) : <div className="mu">Nobody has joined yet.</div>}
          <div className="mu" style={{ marginTop: 8 }}>{({ solo: 'Solo work: each learner works on their own.', pair: 'Pairs: learners are paired when you start.', group: 'Groups: learners are put into groups when you start.', class: 'Whole class: the teacher leads and the class answers together.' } as Record<string, string>)[s.mode] ?? ''}</div></section>
        <div className="row"><button className="pri" disabled={busy || joined.length === 0} onClick={() => run(() => api.startSession(id))}>Start activity</button>
          <button className="ghost" disabled={busy} onClick={() => { if (confirm('Cancel this session? Learners will be disconnected.')) void run(() => api.endSession(id)); }}>Cancel session</button></div></>}
      {s.status !== 'lobby' && <div className="row" style={{ justifyContent: 'flex-end' }}>
        {s.meeting_url && <a href={s.meeting_url} target="_blank" rel="noopener noreferrer"><button className="nv">Open audio class ↗</button></a>}
        <div className="grow" />
        {s.status !== 'ended' && <button disabled={busy} onClick={() => run(() => api.lockSession(id, !s.locked))}>{s.locked ? 'Unlock joining' : 'Lock joining'}</button>}
        {s.status !== 'ended' && <button className="ghost" disabled={busy} onClick={() => { if (confirm('End this session for everyone?')) void run(() => api.endSession(id)); }}>End session</button>}</div>}
      {isQuiz && !inPre && <SimulationPanel s={s} joinedReal={joined.filter(p => !p.is_simulated).length} run={run} />}
      {s.format === 'board' && s.status !== 'lobby' && <>
        <div className="row"><button disabled={busy || s.status === 'ended'} onClick={() => run(() => api.setRuntime(id, { board_locked: !s.runtime?.board_locked }))}>{s.runtime?.board_locked ? 'Unlock board' : 'Lock board'}</button></div>
        <BoardView sid={id} content={s.snapshot.c as any} role="teacher" names={Object.fromEntries(parts.map(p => [p.id, p.display_name]))} locked={!!s.runtime?.board_locked} onError={setErr} /></>}
      {s.family === 'match_build' && <MatchBuildLive sid={id} c={s.snapshot.c as any} f={s.format as MbFormat} mode={s.mode} joined={joined} status={s.status} run={run} />}
      {s.format === 'roleplay' && <RoleplayLive random={s.settings?.pm?.pair?.random !== false} sid={id} c={s.snapshot.c as any} joined={joined} status={s.status} run={run} />}
      {s.format === 'infogap' && <InfogapLive random={s.settings?.pm?.pair?.random !== false} sid={id} c={s.snapshot.c as any} joined={joined} status={s.status} reveal={!!s.runtime?.ig_reveal} run={run} />}
      {s.format === 'fsw' && s.status !== 'lobby' && <FswLive sid={id} content={s.snapshot.c as any} joined={joined} />}
      {s.format === 'questionnaire' && s.status !== 'lobby' && <QuestionnaireLive sid={id} content={s.snapshot.c as any} joined={joined} />}
      {s.format === 'interview' && <InterviewLive random={s.settings?.pm?.pair?.random !== false} sid={id} joined={joined} status={s.status} run={run} />}
      {s.status === 'live' && !inPre && q && !free && s.mode === 'class' && (s.settings?.pm?.class?.pick ?? 'all') !== 'all' && (() => {
        const spot = s.runtime?.spot as string | undefined; const nm = joined.find(p => p.id === spot)?.display_name;
        const pickAny = () => { const pool = joined.filter(p => p.id !== spot); const c = (pool.length ? pool : joined)[Math.floor(Math.random() * Math.max(1, (pool.length ? pool : joined).length))]; if (c) void run(() => api.setSpotlight(id, c.id)); };
        return <section className="card" data-cc="answering-now"><h2>Answering now</h2>
          <div className="row"><b className="grow">{nm ?? 'Nobody chosen yet'}</b>
            <button disabled={busy || joined.length === 0 || s.q_state !== 'open'} onClick={pickAny}>{nm ? 'Pick someone else' : 'Pick a learner'}</button>
            {s.settings?.pm?.class?.pick === 'teacher' && <select aria-label="Choose a learner" value={spot ?? ''} disabled={busy || s.q_state !== 'open'} onChange={e => { if (e.target.value) void run(() => api.setSpotlight(id, e.target.value)); }}><option value="">Choose…</option>{joined.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>}</div>
          <p className="mu">Only this learner can answer this question for the class.</p></section>;
      })()}
      {s.status === 'live' && !inPre && q && !free && (
        <section className="card">
          <div className="row"><b className="grow">Question {s.current_index + 1} of {qs.length}</b><Countdown deadline={s.q_state === 'open' ? s.q_deadline : null} /><span className="badge">{s.q_state}</span></div>
          <div className="qbox"><div className="mu" style={{ color: '#b9c3ee' }}>Question {s.current_index + 1} / {qs.length} · {QTYPE[q.type] ?? q.type} · {q.pts ?? 10} pts</div><div className="qx" style={{ margin: '8px 0' }}>{q.text || (q.type === 'sc' ? 'Sentence completion' : '')}</div><div className="mu" style={{ color: '#b9c3ee' }} data-cc="answered-count">{subs.filter(x => x.item_id === q.id && joinedIds.has(x.participant_id)).length} of {joined.length} answered</div></div>
          <div className="row">
            <button disabled={busy || s.current_index === 0} onClick={() => run(() => api.goToQuestion(id, s.current_index - 1))}>◀ Previous</button>
            {s.q_state === 'open' && <button disabled={busy} onClick={() => run(() => api.closeQuestion(id))}>Close question</button>}
            {(s.q_state === 'open' || s.q_state === 'closed') && <button className="pri" disabled={busy} onClick={() => run(() => api.revealQuestion(id))}>Reveal answer</button>}
            <button disabled={busy || s.current_index >= qs.length - 1} onClick={() => run(() => api.goToQuestion(id, s.current_index + 1))}>Next ▶</button>
          </div>
          {answered(q.id) && <p className="mu">Answer key and explanation are now visible to learners.</p>}
        </section>)}
      {s.status === 'live' && isQuiz && free && <section className="card"><p>Free mode: learners move through the quiz at their own pace. End the session when everyone is done.</p></section>}
      <section className="card"><h2>{isQuiz ? 'Scores' : 'Learners'} ({joined.length}/{s.max_participants})</h2>
        <table><thead><tr><th>#</th><th>Learner</th>{isQuiz && !free && <th>This question</th>}{isQuiz && <th>Correct</th>}{showPts && <th>Points</th>}<th /></tr></thead><tbody>
          {[...joined].sort((a, b) => (board.find(x => x.participant === a.id)?.rank ?? 99) - (board.find(x => x.participant === b.id)?.rank ?? 99)).map(p => { const row = board.find(b => b.participant === p.id); return (
            <tr key={p.id}><td>{row?.rank ?? '–'}</td><td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Av name={p.display_name} size={26} /><b>{p.display_name}</b></span>{p.is_simulated && <span className="badge" title="Virtual test participant"> test</span>}</td>{isQuiz && !free && <td>{subOf(p.id, q?.id) ? 'Answered' : '—'}</td>}{isQuiz && <td>{correctN(p.id)} correct</td>}{showPts && <td><b>{row?.points ?? 0}</b></td>}
              <td className="right">{s.status !== 'ended' && <button className={target === p.id ? 'pri' : ''} onClick={() => setTarget(target === p.id ? null : p.id)}>Message</button>} <button onClick={() => run(() => api.awardPoints(id, p.id, 1))}>+1</button> <button onClick={() => run(() => api.awardPoints(id, p.id, -1))}>−1</button> <button className="ghost" onClick={() => { if (confirm('Remove ' + p.display_name + '?')) void run(() => api.removeParticipant(id, p.id)); }}>Remove</button></td></tr>); })}
        </tbody></table>
      </section>
      {s.status !== 'lobby' && !inPre && <ControlCentre s={s} joined={joined} target={target} setTarget={setTarget} run={run} />}
    </main>
  );
}

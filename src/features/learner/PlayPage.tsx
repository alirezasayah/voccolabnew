import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, ERROR_TEXT, subscribeSession } from '../../lib/api';
import type { LeaderRow, MyState, Reveal } from '../../lib/types';
import type { Question } from '../../engine/types';
import { hasAnswer } from '../../engine/grading';
import { Countdown } from '../shared/Countdown';
import { BoardView } from '../board/BoardView';
import { InterviewPlay } from '../interview/InterviewParts';
import { RoleplayPlay } from '../roleplay/RoleplayParts';
import { MatchBuildPlay } from '../matchbuild/MatchBuildParts';
import { InfogapPlay } from '../infogap/InfogapParts';
import { FswPlay } from '../fsw/FswParts';
import { QuestionnairePlay } from '../questionnaire/QuestionnaireParts';
import { PlayerCard } from './PlayerCard';
import { play, setClassLimit } from '../../lib/sound';

export function PlayPage() {
  const { sessionId = '' } = useParams();
  const [st, setSt] = useState<MyState | null>(null);
  const [reveals, setReveals] = useState<Reveal[]>([]);
  const [board, setBoard] = useState<LeaderRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const offset = useRef(0);
  const refresh = useCallback(async () => {
    try {
      const s = await api.myState(sessionId);
      if (!s.removed) offset.current = new Date(s.server_time).getTime() - Date.now();
      setSt(s); setErr(null);
      if (!s.removed) { const [r, l] = await Promise.all([api.reveals(sessionId), api.leaderboard(sessionId)]); setReveals(r); setBoard(l.visible ? l.rows : null); }
    } catch (e) { setErr((e as Error).message.includes('not_in_session') ? 'You are not in this session. Go back and join with the code.' : 'Connection problem. Trying again…'); }
  }, [sessionId]);
  useEffect(() => { void refresh(); const off = subscribeSession(sessionId, () => void refresh()); const poll = setInterval(refresh, 3000); return () => { off(); clearInterval(poll); }; }, [sessionId, refresh]);
  const runtimeSound = st?.session.runtime?.sound; const status = st?.session.status; const idxNow = st?.session.current_index; const fmtNow = st?.session.format;
  const myPts = st ? board?.find(r => r.participant === st.participant.id)?.points : undefined; const myRank = st ? board?.find(r => r.participant === st.participant.id)?.rank : undefined;
  const last = useRef<{ pts?: number; idx?: number; fmt?: string; status?: string; rev: number }>({ rev: -1 });
  useEffect(() => { setClassLimit(runtimeSound); }, [runtimeSound]);
  useEffect(() => {
    const l = last.current; const mineRev = reveals.filter(r => r.my_correct !== undefined && r.my_correct !== null && r.answered);
    if (l.rev >= 0 && mineRev.length > l.rev) { const r = mineRev[mineRev.length - 1]; play(r.my_correct ? 'correct' : 'wrong'); }
    l.rev = mineRev.length;
    if (l.pts !== undefined && myPts !== undefined && myPts > l.pts) play('coin');
    if (myPts !== undefined) l.pts = myPts;
    if ((l.idx !== undefined && idxNow !== undefined && idxNow !== l.idx && status === 'live') || (l.fmt !== undefined && fmtNow !== l.fmt)) play('round');
    l.idx = idxNow; l.fmt = fmtNow;
    if (l.status && l.status !== 'ended' && status === 'ended' && myRank === 1 && (myPts ?? 0) > 0) play('winner');
    l.status = status;
  }, [reveals, myPts, myRank, idxNow, fmtNow, status]);
  if (!st) return <main className="phone"><p>{err ?? 'Loading…'}</p></main>;
  if (st.removed) return <main className="phone"><h1>You were removed from this session</h1></main>;
  const s = st.session; const isQuiz = s.family === 'answer_check'; const qs = isQuiz ? s.snapshot.c.qs : []; const free = s.settings?.set?.mode === 'free';
  const answeredIds = new Set(st.answered.map(a => a.item_id));
  const freeIdx = Math.min(answeredIds.size, qs.length);               // free mode: your own position
  const idx = free ? freeIdx : s.current_index;
  const q = qs[idx];
  const mine = board?.find(r => r.participant === st.participant.id);
  const live = s.status === 'live' && !s.runtime?.paused;
  return (
    <main className="phone">
      <header className="row"><b className="grow">{s.title}</b><span className="pill">{mine ? mine.points + ' pts' : ''}</span><PlayerCard sid={sessionId} st={st} ended={s.status === 'ended'} /></header>
      {s.status === 'live' && s.runtime?.paused && <section className="card center" data-cc="paused"><h2>⏸ Paused</h2><p>Your teacher paused the class. Wait for the next instruction.</p></section>}
      {err && <div className="note" role="status">{err}</div>}
      {s.meeting && <a className="meet" href={s.meeting.url} target="_blank" rel="noopener noreferrer">Open audio class ↗</a>}
      {s.status === 'lobby' && <section className="card center"><h2>You are in, {st.participant.display_name}</h2><p>Waiting for your teacher to start.</p><p className="mu">{s.snapshot.instr}</p></section>}
      {s.status === 'ended' && <Final board={board} me={st.participant.id} />}
      {(s.status === 'live' || s.status === 'ended') && s.format === 'board' && <BoardPlay sid={sessionId} st={st} onError={setErr} />}
      {live && s.format === 'interview' && <InterviewPlay sid={sessionId} st={st} />}
      {live && s.family === 'match_build' && <MatchBuildPlay sid={sessionId} st={st} />}
      {live && s.format === 'roleplay' && <RoleplayPlay sid={sessionId} st={st} />}
      {live && s.format === 'infogap' && <InfogapPlay sid={sessionId} st={st} />}
      {live && s.format === 'fsw' && <FswPlay sid={sessionId} st={st} />}
      {live && s.format === 'questionnaire' && <QuestionnairePlay sid={sessionId} st={st} />}
      {live && isQuiz && q && <QuestionView key={q.id} sid={sessionId} q={q} idx={idx} total={qs.length} s={s} answered={answeredIds.has(q.id)} reveal={reveals.find(r => r.item_id === q.id)} free={free} offset={offset.current} onDone={refresh} />}
      {live && isQuiz && !q && <section className="card center"><h2>All done!</h2><p>Wait for your teacher to finish the session.</p></section>}
      {s.status !== 'lobby' && board && <Leaderboard rows={board} me={st.participant.id} />}
    </main>
  );
}

function QuestionView({ sid, q, idx, total, s, answered, reveal, free, offset, onDone }: { sid: string; q: Question; idx: number; total: number; s: MyState['session']; answered: boolean; reveal?: Reveal; free: boolean; offset: number; onDone: () => void }) {
  const [ans, setAns] = useState<any>(q.type === 'ms' ? [] : q.type === 'sc' ? (q.blanks ?? []).map(() => '') : q.type === 'tf' ? null : '');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [instant, setInstant] = useState<{ correct?: boolean; points?: number; explanation?: string } | null>(null);
  const open = free || s.q_state === 'open';
  async function submit() {
    setBusy(true); setMsg(null);
    try { const r = await api.submit(sid, q.id, ans); if (!r.accepted) setMsg(ERROR_TEXT[r.reason ?? ''] ?? 'Not accepted.'); else if (free) setInstant(r); onDone(); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  const ready = hasAnswer(q, ans);
  return (
    <section className="card">
      <div className="row"><span className="mu grow">Question {idx + 1} of {total} · {q.pts} pts</span>{!free && s.q_state === 'open' && <Countdown deadline={s.q_deadline} offsetMs={offset} />}</div>
      {q.type !== 'sc' && <p className="big">{q.text}</p>}
      {q.type === 'sc' && <p className="big">{q.text || 'Fill in the blank'}</p>}
      <fieldset disabled={!open || answered || busy} className="answers">
        {(q.type === 'mc' || q.type === 'ms') && q.opts!.map(o => (
          <label key={o.id} className={'opt ' + (q.type === 'mc' ? (ans === o.id ? 'sel' : '') : (ans as string[]).includes(o.id) ? 'sel' : '')}>
            <input type={q.type === 'mc' ? 'radio' : 'checkbox'} name={q.id} checked={q.type === 'mc' ? ans === o.id : (ans as string[]).includes(o.id)}
              onChange={e => setAns(q.type === 'mc' ? o.id : e.target.checked ? [...ans, o.id] : (ans as string[]).filter(x => x !== o.id))} />{o.t}</label>))}
        {q.type === 'tf' && [true, false].map(v => <label key={String(v)} className={'opt ' + (ans === v ? 'sel' : '')}><input type="radio" name={q.id} checked={ans === v} onChange={() => setAns(v)} />{v ? 'True' : 'False'}</label>)}
        {q.type === 'sa' && <input className="text" value={ans} onChange={e => setAns(e.target.value)} placeholder="Type your answer" autoComplete="off" autoCapitalize="off" />}
        {q.type === 'sc' && (q.blanks ?? []).map((b, i) => <input key={b.id} className="text" value={ans[i]} onChange={e => setAns((a: string[]) => a.map((x, j) => (j === i ? e.target.value : x)))} placeholder={'Blank ' + (i + 1)} autoComplete="off" autoCapitalize="off" />)}
      </fieldset>
      {msg && <div className="err" role="alert">{msg}</div>}
      {!answered && open && <button className="pri big" disabled={!ready || busy} onClick={submit}>{busy ? 'Sending…' : 'Submit answer'}</button>}
      {answered && !reveal && !instant && <p className="note">Answer sent. Waiting for your teacher to reveal the result.</p>}
      {!open && !answered && !reveal && <p className="note">This question is closed.</p>}
      {(reveal || instant) && <Feedback reveal={reveal} instant={instant} q={q} />}
    </section>
  );
}

function Feedback({ reveal, instant, q }: { reveal?: Reveal; instant: { correct?: boolean; points?: number; explanation?: string } | null; q: Question }) {
  const ok = reveal ? reveal.my_correct : instant?.correct; const answered = reveal ? reveal.answered : true; const pts = reveal ? reveal.my_points : instant?.points ?? 0;
  const key = reveal?.key; const expl = reveal?.key?.expl ?? instant?.explanation;
  const keyText = key && (q.type === 'mc' || q.type === 'ms' ? (key.correct as string[]).map(id => q.opts!.find(o => o.id === id)?.t).join(', ') : q.type === 'tf' ? (key.tf ? 'True' : 'False') : q.type === 'sa' ? (key.accepted as string[]).filter(Boolean).join(' / ') : (key.blanks as { acc: string }[]).map(b => b.acc.split('|')[0]).join(' / '));
  return (
    <div className={'fb ' + (!answered ? 'no' : ok ? 'ok' : 'bad')} role="status">
      <b>{!answered ? 'Not answered' : ok ? 'Correct' : 'Incorrect'}</b><span className="pts">+{pts} pts</span>
      {!ok && keyText && <div>Correct answer: <b>{keyText}</b></div>}{expl && <div className="mu">{expl}</div>}
    </div>
  );
}
function Leaderboard({ rows, me }: { rows: LeaderRow[]; me: string }) {
  return <section className="card"><h2>Leaderboard</h2><ol className="lb">{rows.slice(0, 8).map(r => <li key={r.participant} className={r.participant === me ? 'me' : ''}><span>#{r.rank}</span><b className="grow">{r.name}</b><span>{r.points}</span></li>)}</ol></section>;
}
function Final({ board, me }: { board: LeaderRow[] | null; me: string }) {
  const mine = board?.find(r => r.participant === me);
  return <section className="card center"><h2>Session finished</h2>{mine ? <p>You scored <b>{mine.points}</b> points. Rank #{mine.rank}.</p> : <p>Thanks for taking part.</p>}</section>;
}

function BoardPlay({ sid, st, onError }: { sid: string; st: MyState; onError: (m: string) => void }) {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => { void api.listParticipants(sid).then(ps => setNames(Object.fromEntries(ps.map(p => [p.id, p.display_name])))).catch(() => undefined); }, [sid]);
  return <BoardView sid={sid} content={st.session.snapshot.c as any} role="learner" me={st.participant.id} names={names} locked={st.session.status === 'ended' || !!st.session.runtime?.board_locked} onError={onError} />;
}

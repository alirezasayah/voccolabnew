import { spotInfo, shuffleFor } from './classMode';
import { PreLearner } from '../pre/PreParts';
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
import { Av, Hint, PhoneShell, ChromeCtx, type Chrome } from './PhoneShell';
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
  const [chrome, setChrome] = useState<Chrome | null>(null);
  const [ack, setAck] = useState<number | null>(null);   // free mode: how many questions this learner has moved past
  useEffect(() => { const f = () => void refresh(); const n = () => setAck(a => (a ?? 0) + 1); window.addEventListener('cc-refresh', f); window.addEventListener('cc-next', n); return () => { window.removeEventListener('cc-refresh', f); window.removeEventListener('cc-next', n); }; }, [refresh]);
  useEffect(() => { if (st && !st.removed && ack === null) setAck(st.answered.length); }, [st, ack]);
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
  if (!st) return <PhoneShell title="VOCCO Lab"><div className="wc" style={{ textAlign: 'center' }}><h4>{err ?? 'Loading…'}</h4></div></PhoneShell>;
  if (st.removed) return <PhoneShell title="VOCCO Lab"><div className="wc" style={{ textAlign: 'center' }}><h4>You were removed from this session</h4><div className="mu">Ask your teacher if you think this is a mistake.</div></div></PhoneShell>;
  const s = st.session; const isQuiz = s.family === 'answer_check'; const qs = isQuiz ? s.snapshot.c.qs : []; const free = s.settings?.set?.mode === 'free';
  const answeredIds = new Set(st.answered.map(a => a.item_id));
  const freeIdx = Math.min(ack ?? answeredIds.size, qs.length);       // free mode: your own position (moves on when you press Next)
  const idx = free ? freeIdx : s.current_index;
  const q = qs[idx];
  const mine = board?.find(r => r.participant === st.participant.id);
  const inPre = s.status === 'live' && s.runtime?.stage === 'pre';
  const live = s.status === 'live' && !s.runtime?.paused && !inPre;
  const quizLive = live && isQuiz && !!q;
  const revealed = q ? reveals.find(r => r.item_id === q.id) : undefined;
  const subtitle = quizLive ? `Question ${idx + 1} of ${qs.length}` : 'You are ' + st.participant.display_name;
  const right = <>{quizLive && !free && s.q_state === 'open' && <Countdown deadline={s.q_deadline} offsetMs={offset.current} />}{mine && <span className="pill">Total {mine.points} coins</span>}<PlayerCard sid={sessionId} st={st} ended={s.status === 'ended'} /></>;
  const prog = quizLive ? ((idx + (revealed || (free && q && answeredIds.has(q.id)) ? 1 : 0)) / qs.length) * 100 : s.status === 'ended' ? 100 : null;
  return (
    <ChromeCtx.Provider value={setChrome}>
    <PhoneShell title={s.title} sub={!quizLive && chrome?.sub ? chrome.sub : subtitle} right={right} prog={!quizLive && chrome?.prog !== undefined ? chrome.prog : prog} err={err}
      foot={!quizLive && chrome && (chrome.label || chrome.hint) ? <>{chrome.label && <button className="pb" disabled={chrome.disabled} onClick={chrome.onClick}>{chrome.label}</button>}{chrome.hint && <div className="hint" style={chrome.label ? { marginTop: 6, fontSize: 11 } : undefined}>{chrome.hint}</div>}</> : quizLive ? <QuizFoot key={q.id} me={st.participant.id} sid={sessionId} q={q} s={s} free={free} answered={answeredIds.has(q.id)} revealed={!!revealed} total={qs.length} idx={idx} /> : undefined}>
      {s.status === 'live' && s.runtime?.paused && <div className="ban no" data-cc="paused"><b>⏸ Paused</b>Your teacher paused the class. Wait for the next instruction.</div>}
      {inPre && !s.runtime?.paused && <PreLearner src={{ ...(s.snapshot as object), fam: s.family, fmt: s.format, mode: s.mode } as never} at={Number(s.runtime?.pre_i) || 0} learnerPaced={(s.snapshot as any)?.pre?.inst?.ctl === 'learner'} vars={{ name: st.participant.display_name }} />}
      {s.meeting && <a className="meet" href={s.meeting.url} target="_blank" rel="noopener noreferrer">Open audio class ↗</a>}
      {s.status === 'lobby' && <Lobby sid={sessionId} me={st.participant.id} instr={s.snapshot.instr} />}
      {s.status === 'ended' && <Final board={board} me={st.participant.id} total={isQuiz ? qs.length : 0} />}
      {(s.status === 'live' || s.status === 'ended') && s.format === 'board' && <BoardPlay sid={sessionId} st={st} onError={setErr} />}
      {live && s.format === 'interview' && <InterviewPlay sid={sessionId} st={st} />}
      {live && s.family === 'match_build' && <MatchBuildPlay sid={sessionId} st={st} />}
      {live && s.format === 'roleplay' && <RoleplayPlay sid={sessionId} st={st} />}
      {live && s.format === 'infogap' && <InfogapPlay sid={sessionId} st={st} />}
      {live && s.format === 'fsw' && <FswPlay sid={sessionId} st={st} />}
      {live && s.format === 'questionnaire' && <QuestionnairePlay sid={sessionId} st={st} />}
      {quizLive && <QuestionView key={q.id} sid={sessionId} q={q} s={s} free={free} answered={answeredIds.has(q.id)} reveal={revealed} me={st.participant.id} board={board} />}
      {live && isQuiz && !q && <div className="wc" style={{ textAlign: 'center' }}><div style={{ fontSize: 42 }}>🏆</div><h4>All done!</h4><div className="mu">Wait for your teacher to finish the session.</div></div>}
    </PhoneShell>
    </ChromeCtx.Provider>
  );
}

function Lobby({ sid, me, instr }: { sid: string; me: string; instr: string }) {
  const [ps, setPs] = useState<{ id: string; display_name: string }[]>([]);
  useEffect(() => { let on = true; const f = () => api.listParticipants(sid).then(r => { if (on) setPs(r); }).catch(() => undefined); void f(); const t = setInterval(f, 3000); return () => { on = false; clearInterval(t); }; }, [sid]);
  return <>
    <div style={{ textAlign: 'center', margin: '6px 0 14px' }}><div style={{ fontSize: 30 }}>⭐</div><div style={{ fontSize: 22, fontWeight: 800 }}>You're in!</div><div style={{ color: '#B8B0D0' }}>Waiting for your teacher to start…</div></div>
    {instr && <div className="wc"><h4>How this works</h4><div className="mu" style={{ color: 'var(--ink)' }}>{instr}</div></div>}
    <div className="wc dk"><h4>In the room ({ps.length})</h4>{ps.map(x => <div key={x.id} className={'lr ' + (x.id === me ? 'me' : '')}><Av name={x.display_name} />{x.display_name}</div>)}</div>
  </>;
}

const INSTR: Record<string, string> = { mc: 'Choose the correct answer.', ms: 'Select all the correct answers.', tf: 'Choose True or False.', sa: 'Type your answer.', sc: 'Complete the sentence.' };
const LET = 'ABCDEFGH';
type QAns = string | string[] | boolean | null;
// The answer being typed lives in a small shared store so the bottom Submit button (in the phone footer) can send it.
const draft = new Map<string, QAns>();
const initialAns = (q: Question): QAns => draft.get(q.id) ?? (q.type === 'ms' ? [] : q.type === 'sc' ? (q.blanks ?? []).map(() => '') : q.type === 'tf' ? null : '');

function QuestionView({ sid, q, s, answered, reveal, free, me, board }: { sid: string; q: Question; s: MyState['session']; answered: boolean; reveal?: Reveal; free: boolean; me: string; board: LeaderRow[] | null }) {
  const [ans, setAnsState] = useState<any>(() => initialAns(q));
  const setAns = (v: any) => { const n = typeof v === 'function' ? v(ans) : v; draft.set(q.id, n); setAnsState(n); window.dispatchEvent(new Event('cc-draft')); };
  const [instant, setInstant] = useState<{ correct?: boolean; points?: number; explanation?: string } | null>(() => instantStore.get(q.id) ?? null);
  useEffect(() => { const f = () => setInstant(instantStore.get(q.id) ?? null); window.addEventListener('cc-instant', f); return () => window.removeEventListener('cc-instant', f); }, [q.id]);
  const open = free || s.q_state === 'open';
  const spot = spotInfo(s.mode, s.settings, s.runtime, me); const spotName = board?.find(r => r.participant === spot.spotId)?.name;
  const locked = !open || answered || (!free && spot.blocked); const fb = !!(reveal || instant);
  const opts = q.opts && s.settings?.cap?.rand?.options ? shuffleFor(q.opts, me + '|' + q.id) : q.opts;
  const shown = answered && reveal ? reveal.my_answer : ans;
  return (
    <>
      {!free && !spot.classAll && open && !answered && (spot.mine ? <div className="ban ok" data-cc="your-turn"><b>It is your turn!</b>Answer for the whole class.</div> : <div className="ban" data-cc="not-your-turn"><b>{spotName ? spotName + ' is answering' : 'Waiting for the chosen learner'}</b>Listen and follow along.</div>)}
      <div className="wc">
        <div className="qmeta"><span className="qinst">{INSTR[q.type]}</span><span>{q.pts} coins</span></div>
        {q.type !== 'sc' && <div className="qx">{q.text}</div>}
        {(q.type === 'mc' || q.type === 'ms') && opts!.map((o, j) => {
          const chosen = q.type === 'mc' ? shown === o.id : ((shown as string[]) ?? []).includes(o.id); const correct = !!reveal?.key?.correct && (reveal.key.correct as string[]).includes(o.id);
          const cls = reveal ? (correct ? 'ok' : chosen ? 'bad' : '') : chosen ? 'sel' : '';
          return <button key={o.id} className={'opt ' + cls} disabled={locked} onClick={() => setAns(q.type === 'mc' ? o.id : chosen ? (ans as string[]).filter(x => x !== o.id) : [...(ans as string[]), o.id])}><b>{LET[j]}</b>{o.t}{reveal && correct ? ' ✓' : ''}</button>;
        })}
        {q.type === 'tf' && <div className="tfg">{[true, false].map(v => { const chosen = shown === v; const correct = reveal?.key ? reveal.key.tf === v : false; const cls = reveal ? (correct ? 'ok' : chosen ? 'bad' : '') : chosen ? 'sel' : '';
          return <button key={String(v)} className={'opt ' + cls} disabled={locked} onClick={() => setAns(v)}>{v ? 'True' : 'False'}</button>; })}</div>}
        {q.type === 'sa' && (locked
          ? <div className={'fld ' + (reveal ? (reveal.my_correct ? 'ok' : 'bad') : '')}>{reveal && <i>{reveal.my_correct ? '✓' : '✕'}</i>}<span>{String(shown || '—')}</span></div>
          : <div className="fld"><input value={ans} onChange={e => setAns(e.target.value)} placeholder="Type your answer" autoComplete="off" autoCapitalize="off" /></div>)}
        {q.type === 'sc' && <div className="qx" style={{ lineHeight: 2.2 }}>{(q.text || '___').split(/___+/).map((t, i, arr) => <span key={i}>{t}{i < arr.length - 1 && (locked
          ? <b style={{ borderBottom: '3px solid #813FFF' }}>{String(((shown as string[]) ?? [])[i] || '___')}</b>
          : <input className="gap" value={(ans as string[])[i] ?? ''} onChange={e => setAns((a: string[]) => a.map((x, j) => (j === i ? e.target.value : x)))} autoComplete="off" autoCapitalize="off" />)}</span>)}</div>}
      </div>
      {fb && <Feedback reveal={reveal} instant={instant} q={q} me={me} board={board} />}
      {answered && !fb && <div className="ban no"><b>Answer locked in ✓</b>Waiting for the others…</div>}
      {!open && !answered && !fb && <div className="ban no"><b>Time's up</b>No answer was submitted. Waiting for the teacher to reveal the answer…</div>}
    </>
  );
}

const instantStore = new Map<string, { correct?: boolean; points?: number; explanation?: string }>();
function QuizFoot({ sid, q, s, me, free, answered, revealed, total, idx }: { sid: string; me: string; q: Question; s: MyState['session']; free: boolean; answered: boolean; revealed: boolean; total: number; idx: number }) {
  const [, force] = useState(0); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { const f = () => force(n => n + 1); window.addEventListener('cc-draft', f); window.addEventListener('cc-instant', f); return () => { window.removeEventListener('cc-draft', f); window.removeEventListener('cc-instant', f); }; }, []);
  const open = free || s.q_state === 'open'; const ans = initialAns(q); const ready = hasAnswer(q, ans as any);
  async function submit() {
    setBusy(true); setMsg(null);
    try { const r = await api.submit(sid, q.id, ans); if (!r.accepted) setMsg(ERROR_TEXT[r.reason ?? ''] ?? 'Not accepted.'); else if (free) { instantStore.set(q.id, r); window.dispatchEvent(new Event('cc-instant')); } window.dispatchEvent(new Event('cc-refresh')); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  if (!free && !answered && open && spotInfo(s.mode, s.settings, s.runtime, me).blocked) return <Hint>Only the chosen learner answers this one.</Hint>;
  if (!answered && open) return <>{msg && <div className="err" role="alert">{msg}</div>}<button className="pb" disabled={!ready || busy} onClick={submit}>{busy ? 'Sending…' : 'Submit ✓'}</button></>;
  if (free && (answered || instantStore.has(q.id))) return <button className="pb" onClick={() => window.dispatchEvent(new Event('cc-next'))}>{idx + 1 < total ? 'Next question →' : 'Finish →'}</button>;
  return <Hint>{revealed ? 'Waiting for the next question…' : 'Hang tight…'}</Hint>;
}

function Feedback({ reveal, instant, q, me, board }: { reveal?: Reveal; instant: { correct?: boolean; points?: number; explanation?: string } | null; q: Question; me: string; board: LeaderRow[] | null }) {
  const ok = reveal ? reveal.my_correct : instant?.correct; const answered = reveal ? reveal.answered : true; const pts = reveal ? reveal.my_points : instant?.points ?? 0;
  const key = reveal?.key; const expl = reveal?.key?.expl ?? instant?.explanation;
  const keyText = key && (q.type === 'mc' || q.type === 'ms' ? (key.correct as string[]).map(id => q.opts!.find(o => o.id === id)?.t).join(', ') : q.type === 'tf' ? (key.tf ? 'True' : 'False') : q.type === 'sa' ? (key.accepted as string[]).filter(Boolean).join(' / ') : (key.blanks as { acc: string }[]).map(b => b.acc.split('|')[0]).join(' / '));
  const cls = !answered ? 'no' : ok ? 'ok' : 'bad'; const mine = board?.find(r => r.participant === me);
  return (
    <div className={'fbc ' + cls} role="status">
      <div className="fbh"><b>{!answered ? 'Not answered' : ok ? 'Correct' : 'Incorrect'}</b><span className="pts">+{pts} coins</span></div>
      {!ok && keyText && <div className="fbk"><span>Correct answer</span><b>{keyText}</b></div>}
      {expl && <div className="fbe">{expl}</div>}
      {mine && <div className="fbs"><span>This question <b>+{pts}</b></span><span>Session total <b>{mine.points}</b></span><span>Rank <b>#{mine.rank}</b></span></div>}
    </div>
  );
}

function Final({ board, me, total }: { board: LeaderRow[] | null; me: string; total: number }) {
  const mine = board?.find(r => r.participant === me);
  return <>
    <div style={{ textAlign: 'center', margin: '8px 0 14px' }}><div style={{ fontSize: 42 }}>🏆</div><div style={{ fontSize: 22, fontWeight: 800 }}>Activity complete!</div></div>
    {mine && <div className="wc"><div className="kv"><span>Your score</span><b>{mine.points} coins</b></div>{total > 0 && <div className="kv"><span>Questions</span><b>{total}</b></div>}<div className="kv"><span>Your rank</span><b>#{mine.rank}</b></div></div>}
    {board && board.length > 0 && <div className="wc dk"><h4>Leaderboard</h4>{board.slice(0, 5).map(r => <div key={r.participant} className={'lr ' + (r.participant === me ? 'me' : '')}><b style={{ width: 20 }}>{r.rank}</b><Av name={r.name} size={28} /><span style={{ flex: 1 }}>{r.name}</span><b>{r.points}</b></div>)}</div>}
    <Hint>Your teacher will tell you what is next.</Hint>
  </>;
}

function BoardPlay({ sid, st, onError }: { sid: string; st: MyState; onError: (m: string) => void }) {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => { void api.listParticipants(sid).then(ps => setNames(Object.fromEntries(ps.map(p => [p.id, p.display_name])))).catch(() => undefined); }, [sid]);
  return <BoardView sid={sid} content={st.session.snapshot.c as any} role="learner" me={st.participant.id} names={names} locked={st.session.status === 'ended' || !!st.session.runtime?.board_locked} onError={onError} />;
}

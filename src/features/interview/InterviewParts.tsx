import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import { usePhoneChrome } from '../learner/PhoneShell';
import { shuffled } from '../../engine/groups';
import type { GroupRow, IvView, MyState, Participant } from '../../lib/types';
import { pairPlan, questionsFor, type InterviewContent } from './model';

/** Teacher side, shown for Exchange & Interview sessions. Learners talk in the external meeting; this only pairs them and tracks who is with whom. */
export function InterviewLive({ sid, joined, status, run, random }: { random?: boolean; sid: string; joined: Participant[]; status: string; run: (f: () => Promise<void>) => Promise<void> }) {
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const load = () => api.listGroups(sid).then(setGroups).catch(() => undefined);
  useEffect(() => { void load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [sid]);
  const [prog, setProg] = useState<Record<string, Record<string, any>>>({});
  useEffect(() => { const f = () => api.ivStates(sid).then(r => setProg(Object.fromEntries(r.map(x => [x.group_id, x.state])))).catch(() => undefined); void f(); const t = setInterval(f, 3000); return () => clearInterval(t); }, [sid]);
  const name = (id: string) => joined.find(p => p.id === id)?.display_name ?? 'left';
  const unpaired = joined.filter(p => !groups.some(g => g.members.some(m => m.participant === p.id)));
  return (
    <section className="card" data-cc="interview-live">
      <div className="row"><h2 className="grow">Pairs</h2>
        {status !== 'ended' && <button className="pri" disabled={joined.length < 2} onClick={() => run(async () => { await api.setGroups(sid, pairPlan(joined.map(p => p.id), a => (random === false ? a : shuffled(a)))); await load(); })}>{groups.length ? 'Re-pair everyone' : 'Make pairs'}</button>}</div>
      {joined.length < 2 && <p className="mu">At least two learners must join before pairs can be made.</p>}
      {groups.length === 0 && joined.length >= 2 && <p className="mu">Pairs are random. Learners see their partner as soon as pairs exist.</p>}
      <ul className="list">{groups.map(g => <li key={g.id}><b>{g.label}</b>: {g.members.map(m => `${name(m.participant)} (${m.role})`).join(' · ')} <span className="stat g" data-cc="iv-progress">{ivText(prog[g.id])}</span>{g.members.length > 2 && <span className="mu"> · group of three</span>}</li>)}</ul>
      {groups.length > 0 && unpaired.length > 0 && <p className="mu">Joined after pairing, not paired yet: {unpaired.map(p => p.display_name).join(', ')}. Re-pair to include them.</p>}
    </section>
  );
}

function ivText(st?: Record<string, any>) { if (!st) return 'Not started'; if (st.phase === 'done') return 'Finished'; if (st.phase === 'switch') return 'Switching roles'; return 'Round ' + (Number(st.round) + 1) + ' · question ' + (Number(st.qi) + 1); }

/** Learner side, same flow as the prototype: intro, one question at a time, "Answer received", switch roles, finished. Progress is self-reported. */
export function InterviewPlay({ sid, st }: { sid: string; st: MyState }) {
  const [group, setGroup] = useState<GroupRow | null | undefined>(undefined);
  const [names, setNames] = useState<Record<string, string>>({});
  const [iv, setIv] = useState<IvView | null>(null);
  const [go, setGo] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = useCallback(async () => {
    try {
      const [gs, ps, v] = await Promise.all([api.listGroups(sid), api.listParticipants(sid), api.ivGet(sid)]);
      setGroup(gs.find(g => g.members.some(m => m.participant === st.participant.id)) ?? null);
      setNames(Object.fromEntries(ps.map(p => [p.id, p.display_name])));
      if (v.state) { setIv(v.state); setNote(n => ({ ...v.state!.notes, ...n })); }
    } catch { setGroup(g => g ?? null); }
  }, [sid, st.participant.id]);
  useEffect(() => { void load(); const t = setInterval(load, 2500); return () => clearInterval(t); }, [load]);
  const c = st.session.snapshot.c as unknown as InterviewContent;
  const me = group?.members.find(m => m.participant === st.participant.id);
  const pn = group ? group.members.filter(m => m.participant !== st.participant.id).map(m => names[m.participant] ?? 'your partner').join(' & ') : '';
  const started = !!iv && (iv.round > 0 || iv.qi > 0 || iv.phase !== 'run');
  const showRun = go || started;
  const role = me?.role ?? 'A';
  const asked = (r: number) => questionsFor(c, r === 0 ? 'A' : 'B').ask;     // questions asked in round r
  const round = iv?.round ?? 0, qi = iv?.qi ?? 0; const set = asked(round);
  const isAsker = round === 0 ? role === 'A' : role !== 'A';
  const total = asked(0).length + (c.recip ? asked(1).length : 0);
  const doneN = round === 0 ? qi : asked(0).length + qi;
  async function act(a: 'next' | 'switch') { if (busy) return; setBusy(true); setErr(null); try { setIv(await api.ivAct(sid, a, { round, qi })); } catch (e) { setErr(ERROR_TEXT[(e as Error).message] ?? 'Could not save that. Try again.'); } finally { setBusy(false); } }
  function saveNote(key: string, text: string) { setNote(n => ({ ...n, [key]: text })); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => { void api.ivAct(sid, 'note', { key, text }).catch(() => undefined); }, 700); }
  const phase = iv?.phase ?? 'run';
  const nextLabel = qi + 1 < set.length || (c.recip && round === 0 && asked(1).length > 0) ? 'Answer received → Next' : 'Answer received → Finish';
  usePhoneChrome(!group || group.members.length < 2 ? null
    : !showRun ? { label: 'Start →', onClick: () => setGo(true) }
    : phase === 'done' ? { prog: 100, hint: 'Your teacher will tell you what is next.' }
    : phase === 'switch' ? { sub: 'Round 2', prog: 50, label: 'Start round 2 →', disabled: busy, onClick: () => void act('switch') }
    : isAsker ? { sub: 'You ask · round ' + (round + 1), prog: (doneN / total) * 100, label: nextLabel, disabled: busy, hint: 'Tapping records that you got an answer. It is self-reported.', onClick: () => void act('next') }
    : { sub: 'You answer · round ' + (round + 1), prog: (doneN / total) * 100, hint: 'Your partner moves to the next question.' });
  if (group === undefined) return <div className="wc" style={{ textAlign: 'center' }}><h4>Loading…</h4></div>;
  if (!group || group.members.length < 2) return <div className="wc"><h4>Waiting for a partner</h4><div className="mu">Your teacher will pair you with someone.</div></div>;
  const help = String(c.expr ?? '').split('\n').filter(x => x.trim());
  const expr = help.length ? <details className="wc dk"><summary>Useful expressions</summary>{help.map((x, i) => <div key={i} style={{ padding: '3px 0' }}>• {x}</div>)}</details> : null;
  const err_ = err && <div className="err" role="alert">{err}</div>;
  if (!showRun) return <div className="wc" data-cc="interview-play" style={{ textAlign: 'center', padding: '26px 18px' }}><div className="mu" style={{ fontWeight: 600 }}>Interview</div><div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15, margin: '6px 0 14px' }}>{st.session.title}</div><div style={{ fontSize: 17 }}>Take turns asking and answering questions with {pn}.</div></div>;
  if (phase === 'done') return <>
    <div style={{ textAlign: 'center', margin: '8px 0 14px' }}><div style={{ fontSize: 42 }}>🏆</div><div style={{ fontSize: 22, fontWeight: 800 }}>Activity complete!</div></div>
    <div className="wc"><h4>Interview finished</h4><div className="mu">You and {pn} finished {c.recip ? 'both rounds' : 'the round'}.</div></div>
    {c.notes && <div className="wc dk"><h4>Your notes</h4>{(() => { const rows = [0, 1].flatMap(r => ((r === 0 ? role === 'A' : role !== 'A') ? asked(r).map((q, i) => ({ q, t: note[r + '-' + i] })) : [])).filter(x => x.t); return rows.length ? rows.map((x, i) => <div key={i} style={{ margin: '6px 0' }}><b>{x.q.t}</b><div className="mu">{x.t}</div></div>) : <div className="mu">You did not write notes.</div>; })()}</div>}</>;
  if (phase === 'switch') return <div className="wc" data-cc="interview-play" style={{ textAlign: 'center' }}><div style={{ fontSize: 38 }}>🔁</div><h4>Switch roles!</h4><div className="mu">Now {round === 0 && role !== 'A' ? 'you ask' : round === 0 ? pn + ' asks' : 'you ask'} the questions.</div>{err_}</div>;
  const q = set[qi]; const key = round + '-' + qi;
  return isAsker ? <>
    <div className="wc" data-cc="interview-play"><div className="qmeta"><span>Ask {pn}</span><span>Question {qi + 1} of {set.length}</span></div><div className="qx" style={{ fontSize: 21 }}>{q?.t}</div></div>
    {c.notes && <div className="wc dk"><label style={{ marginTop: 0 }} htmlFor="ivnote">Notes (optional)</label><textarea id="ivnote" key={key} value={note[key] ?? ''} maxLength={500} placeholder="Write a few words" onChange={e => saveNote(key, e.target.value)} /></div>}
    {expr}{err_}</> : <>
    <div className="wc" data-cc="interview-play"><div className="qmeta"><span>Your turn to answer</span><span>Question {qi + 1} of {set.length}</span></div><div className="qx">{pn} is asking you a question.</div><div className="mu">Listen and answer in the audio class.</div></div>{expr}{err_}</>;
}

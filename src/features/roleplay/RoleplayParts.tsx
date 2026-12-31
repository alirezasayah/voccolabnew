import { useCallback, useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import { shuffled } from '../../engine/groups';
import type { GroupRow, MyState, Participant } from '../../lib/types';
import { strictPairs } from '../infogap/model';
import { activeStages, cardsFor, clock, evalOf, exprLines, peerAverage, remaining, SCALE_WORDS, TEACHER_VALUES, type RoleplayContent, type RpCard } from './model';

const msg = (e: unknown) => ERROR_TEXT[(e as Error).message] ?? (e as Error).message;
const LABEL = { set: 'Setting', goal: 'Your goal', priv: 'Private information', expr: 'Useful expressions' } as const;

export function RoleplayPlay({ sid, st }: { sid: string; st: MyState }) {
  const c = st.session.snapshot.c as unknown as RoleplayContent; const me = st.participant.id;
  const [card, setCard] = useState<RpCard | null>(null); const [partner, setPartner] = useState(''); const [k, setK] = useState(0); const [refl, setRefl] = useState(''); const [selfR, setSelfR] = useState(0); const [selfT, setSelfT] = useState(''); const [peerR, setPeerR] = useState<Record<string, number>>({}); const [peerT, setPeerT] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [now, setNow] = useState(Date.now());
  const load = useCallback(async () => {
    try { const [r, gs, ps] = await Promise.all([api.rpCard(sid), api.listGroups(sid), api.listParticipants(sid)]);
      setCard(r); const g = gs.find((x: GroupRow) => x.members.some(m => m.participant === me)); const o = g?.members.find(m => m.participant !== me)?.participant; setPartner(ps.find(p => p.id === o)?.display_name ?? ''); } catch (e) { setErr(msg(e)); }
  }, [sid, me]);
  useEffect(() => { void load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!card) return <section className="card center"><p>Loading…</p></section>;
  if (!card.role || !card.card) return <section className="card center"><h2>Waiting for your partner</h2><p>Your teacher is making pairs. With an odd number of learners one learner waits this round.</p></section>;
  const r = card.card, cards = cardsFor(r), pr = card.progress, ns = activeStages(c);
  const go = async (fn: () => Promise<RpCard>) => { setBusy(true); setErr(null); try { setCard(await fn()); } catch (e) { setErr(msg(e)); } finally { setBusy(false); } };
  const hdr = <p className="mu">Role-play with {partner || 'your partner'} · you are <b>{r.name}</b></p>;
  if (pr?.step === 'done') return <section className="card center" data-cc="rp-done"><h2>Role-play finished</h2><p>You played {r.name}{partner ? ' with ' + partner : ''}.</p>{pr.reflection && <p className="note">Your note: {pr.reflection}</p>}</section>;
  const ev = evalOf(c);
  if (pr?.step === 'selfev') return (
    <section className="card" data-cc="rp-selfev">{hdr}<h2>How did you do?</h2><p className="mu">Rate your own role-play. This helps you notice what to practise. It does not change your points.</p>
      <div className="row" role="radiogroup" aria-label="Your rating">{SCALE_WORDS[ev.self.scale].map((w, i) => <button key={w} className={selfR === i + 1 ? 'pri' : ''} aria-pressed={selfR === i + 1} onClick={() => setSelfR(i + 1)}>{w}</button>)}</div>
      <textarea rows={2} maxLength={300} value={selfT} onChange={e => setSelfT(e.target.value)} placeholder="Optional: one thing you did well or want to improve" />{err && <div className="err">{err}</div>}
      <button className="pri" disabled={busy || !selfR} onClick={() => void go(() => api.rpSelf(sid, selfR, selfT))}>Next →</button></section>);
  if (pr?.step === 'peerev') {
    const crit = ev.peer.criteria.map(x => x.trim()).filter(Boolean), words = SCALE_WORDS[ev.peer.scale];
    const need = ev.peer.comment === 'required';
    return (
      <section className="card" data-cc="rp-peerev">{hdr}<h2>Rate {partner || 'your partner'}</h2><p className="mu">Be kind and specific. Your teacher sees who wrote what. This does not change anyone's points.</p>
        {crit.map((cr, i) => <div key={cr} className="qa"><b>{cr}</b><div className="row" role="radiogroup" aria-label={cr}>{words.map((w, j) => <button key={w} className={peerR[String(i)] === j + 1 ? 'pri' : ''} aria-pressed={peerR[String(i)] === j + 1} onClick={() => setPeerR(p => ({ ...p, [String(i)]: j + 1 }))}>{w}</button>)}</div></div>)}
        {ev.peer.comment !== 'off' && <textarea rows={2} maxLength={300} value={peerT} onChange={e => setPeerT(e.target.value)} placeholder={need ? 'A short comment (required)' : 'Optional comment'} />}
        {err && <div className="err">{err}</div>}
        <button className="pri" disabled={busy || crit.some((_, i) => !peerR[String(i)]) || (need && !peerT.trim())} onClick={() => void go(() => api.rpPeer(sid, peerR, peerT))}>Next →</button></section>);
  }
  if (pr?.step === 'reflect') return (
    <section className="card" data-cc="rp-reflect">{hdr}<h2>How did it go?</h2><p className="mu">Write a few words about what you and {partner || 'your partner'} agreed. This is your own note.</p>
      <textarea rows={4} maxLength={600} value={refl} onChange={e => setRefl(e.target.value)} placeholder="Optional" />{err && <div className="err">{err}</div>}
      <button className="pri" disabled={busy} onClick={() => void go(() => api.rpReflect(sid, refl))}>Finish ✓</button></section>);
  if (!pr) {
    const kind = cards[Math.min(k, cards.length - 1)], last = k >= cards.length - 1;
    return (
      <section className="card" data-cc="rp-cards">{hdr}<p className="mu">Card {k + 1} / {cards.length}</p>
        <div className={'rpcard ' + (kind === 'priv' ? 'priv' : '')}><h3>{LABEL[kind]}</h3>
          {kind === 'set' && <p className="big">{c.scenario}</p>}{kind === 'goal' && <p className="big">{r.goal}</p>}
          {kind === 'priv' && <><p className="big">{r.priv}</p><p className="mu">🔒 Only you can see this.</p></>}
          {kind === 'expr' && <ul>{exprLines(r.expr).map(x => <li key={x}>💬 {x}</li>)}</ul>}</div>
        {err && <div className="err">{err}</div>}
        <div className="row">{k > 0 && <button className="ghost" onClick={() => setK(k - 1)}>← Back</button>}
          {last ? <button className="pri" disabled={busy} onClick={() => void go(() => api.rpStart(sid))}>Start role-play →</button> : <button className="pri" onClick={() => setK(k + 1)}>Next →</button>}</div></section>);
  }
  const stage = ns[Math.min(pr.stage, ns.length - 1)], more = pr.stage + 1 < ns.length, left = remaining(pr.deadline, now);
  return (
    <section className="card" data-cc="rp-scene">{hdr}
      <h2>Talk with {partner || 'your partner'}.</h2><p className="big">{c.objective}</p>
      {stage && <div className="note">{ns.length > 1 && <div className="mu">Step {pr.stage + 1} of {ns.length}</div>}<b>{stage.prompt}</b>{more && <div><button disabled={busy} onClick={() => void go(() => api.rpNext(sid))}>Next step →</button></div>}</div>}
      {left !== null && <p className="big" data-cc="rp-timer">⏱ {clock(left)}</p>}{left === 0 && <div className="err">Time is up. Finish when you are ready.</div>}
      {err && <div className="err">{err}</div>}
      {r.priv.trim() && <details><summary>🔒 My private information</summary><p><b>Only you can see this.</b><br />{r.priv}</p></details>}
      {exprLines(r.expr).length > 0 && <details><summary>💬 Useful expressions</summary><ul>{exprLines(r.expr).map(x => <li key={x}>{x}</li>)}</ul></details>}
      <button className="pri" disabled={busy} onClick={() => void go(() => api.rpFinish(sid))}>Finish ✓</button></section>);
}

export function RoleplayLive({ sid, c, joined, status, run, random }: { random?: boolean; sid: string; c: RoleplayContent; joined: Participant[]; status: string; run: (f: () => Promise<void>) => Promise<void> }) {
  const [groups, setGroups] = useState<GroupRow[]>([]); const [rows, setRows] = useState<Awaited<ReturnType<typeof api.listRp>>>([]);
  const load = useCallback(async () => { try { const [g, r] = await Promise.all([api.listGroups(sid), api.listRp(sid)]); setGroups(g); setRows(r); } catch { /* keep last */ } }, [sid]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const ev = evalOf(c); const [evs, setEvs] = useState<Awaited<ReturnType<typeof api.listRpEvals>>>([]); const [evErr, setEvErr] = useState<string | null>(null);
  const loadEv = useCallback(async () => { if (!ev.self.on && !ev.peer.on && !ev.teacher.on) return; try { setEvs(await api.listRpEvals(sid)); } catch { /* keep last */ } }, [sid, ev.self.on, ev.peer.on, ev.teacher.on]);
  useEffect(() => { void loadEv(); const t = setInterval(loadEv, 4000); return () => clearInterval(t); }, [loadEv]);
  const evCell = (id: string) => {
    const bits: string[] = [];
    const s = evs.find(e => e.kind === 'self' && e.target_participant === id); if (ev.self.on) bits.push('self ' + (s ? `${s.rating.r}/${ev.self.scale}` : '–'));
    const pa = peerAverage(evs.filter(e => e.kind === 'peer' && e.target_participant === id) as never); if (ev.peer.on) bits.push('partner ' + (pa === null ? '–' : `${pa}/${ev.peer.scale}`));
    return bits.join(' · ');
  };
  const name = (id: string) => joined.find(p => p.id === id)?.display_name ?? 'left';
  const ns = activeStages(c).length, status_ = (id: string) => { const r = rows.find(x => x.participant_id === id); return !r ? 'Reading cards' : r.step === 'done' ? 'Finished' + (r.reflection ? ' · reflection written' : '') : r.step === 'selfev' ? 'Rating themselves' : r.step === 'peerev' ? 'Rating partner' : r.step === 'reflect' ? 'Writing reflection' : `Scene, step ${r.stage + 1} of ${ns}`; };
  const unpaired = joined.filter(p => !groups.some(g => g.members.some(m => m.participant === p.id)));
  return (
    <section className="card" data-cc="roleplay-live">
      <div className="row"><h2 className="grow">Role-play: pairs</h2>{status !== 'ended' && <button className="pri" disabled={joined.length < 2} onClick={() => run(async () => { await api.setGroups(sid, strictPairs(joined.map(p => p.id), a => (random === false ? a : shuffled(a)))); await load(); })}>{groups.length ? 'Re-pair everyone' : 'Make pairs'}</button>}</div>
      <table><thead><tr><th>Pair</th><th>Learner</th><th>Role</th><th>Status</th>{(ev.self.on || ev.peer.on) && <th>Ratings</th>}{ev.teacher.on && <th>Your rating</th>}</tr></thead><tbody>
        {groups.flatMap(g => g.members.map(m => { const t = evs.find(e => e.kind === 'teacher' && e.target_participant === m.participant)?.rating.v; const fin = rows.find(x => x.participant_id === m.participant)?.step === 'done';
          return <tr key={m.participant}><td>{g.label}</td><td>{name(m.participant)}</td><td>{c.roles[m.role === 'B' ? 1 : 0]?.name}</td><td>{status_(m.participant)}</td>{(ev.self.on || ev.peer.on) && <td>{evCell(m.participant)}</td>}
            {ev.teacher.on && <td>{fin ? <span className="row">{TEACHER_VALUES.map(o => <button key={o.v} className={t === o.v ? 'pri' : 'ghost'} aria-pressed={t === o.v} onClick={() => run(async () => { setEvErr(null); try { await api.rpTeacherRate(sid, m.participant, o.v); await loadEv(); } catch (e) { setEvErr(msg(e)); } })}>{o.label}</button>)}</span> : <span className="mu">after they finish</span>}</td>}</tr>; }))}</tbody></table>
      {evErr && <div className="err">{evErr}</div>}
      {(ev.self.on || ev.peer.on || ev.teacher.on) && <p className="mu">Ratings are feedback only. They never change points. Only you can see them.</p>}
      {unpaired.length > 0 && groups.length > 0 && <p className="mu">Not paired: {unpaired.map(p => p.display_name).join(', ')}. With an odd number, one learner waits.</p>}
    </section>);
}

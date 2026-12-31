import { useCallback, useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import { shuffled } from '../../engine/groups';
import type { GroupRow, MyState, Participant } from '../../lib/types';
import { roleName, strictPairs, type IgCard, type InfogapContent, type PublicField } from './model';

const msg = (e: unknown) => ERROR_TEXT[(e as Error).message] ?? (e as Error).message;
const content = (st: MyState) => st.session.snapshot.c as unknown as Omit<InfogapContent, 'fields'> & { fields: PublicField[] };

export function InfogapPlay({ sid, st }: { sid: string; st: MyState }) {
  const c = content(st); const me = st.participant.id;
  const [card, setCard] = useState<IgCard | null>(null); const [names, setNames] = useState<Record<string, string>>({}); const [partner, setPartner] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({}); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [k, gs, ps] = await Promise.all([api.igCard(sid), api.listGroups(sid), api.listParticipants(sid)]);
      setCard(k); const nm = Object.fromEntries(ps.map(p => [p.id, p.display_name])); setNames(nm);
      const g = gs.find((x: GroupRow) => x.members.some(m => m.participant === me)); setPartner(g?.members.find(m => m.participant !== me) ? nm[g.members.find(m => m.participant !== me)!.participant] ?? '' : '');
    } catch (e) { setErr(msg(e)); }
  }, [sid, me]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  if (!card) return <section className="card center"><p>Loading…</p></section>;
  if (!card.role) return <section className="card center"><h2>Waiting for your partner</h2><p>Your teacher is making pairs. If the class has an odd number of learners, one learner waits this round.</p></section>;
  const role = card.role, res = card.result, done = !!res?.done, locked = !!res?.locked, show = (id: string) => (card.reveal ?? []).find(r => r.id === id)?.value;
  const missing = c.fields.filter(f => f.owner !== role), own = card.own ?? [];
  const typed = (id: string) => draft[id] ?? res?.answers?.[id] ?? '';
  async function check() { setBusy(true); setErr(null); try { setCard(await api.igCheck(sid, Object.fromEntries(missing.map(f => [f.id, typed(f.id)])))); } catch (e) { setErr(msg(e)); } finally { setBusy(false); } }
  return (
    <section className="card" data-cc="infogap-play">
      <h2>{c.task}</h2>
      <p className="mu">You are <b>{roleName(c, role)}</b>. Ask {partner || 'your partner'} for the empty fields. Do not show your card.</p>
      {err && <div className="err" role="alert">{err}</div>}
      <h3>Your card</h3>
      <ul>{own.map(f => <li key={f.id}><small>{f.label}</small> <b>{f.value}</b> ✓</li>)}</ul>
      <h3>Shared card: type what {partner || 'your partner'} tells you</h3>
      {missing.map(f => { const s = res?.fs?.[f.id]; return (
        <div key={f.id} className="qa"><label>{f.label}<input value={typed(f.id)} disabled={done || locked || s === 'ok'} maxLength={200} autoComplete="off" placeholder="Type here…" onChange={e => setDraft(d => ({ ...d, [f.id]: e.target.value }))} /></label>
          {s === 'ok' && <div className="note">Correct answer!</div>}{s === 'bad' && <div className="err">{locked ? 'Incorrect answer.' : 'Incorrect answer. Try again.'}</div>}{s === 'miss' && <div className="mu">Please enter an answer.</div>}
          {show(f.id) && s !== 'ok' && <div className="note">Correct answer: {show(f.id)}</div>}</div>); })}
      {done ? <div className="note" role="status"><b>All correct! 🎉</b></div> : locked ? <div className="err">No more attempts.</div> : <button className="pri" disabled={busy} onClick={() => void check()}>Check answers ✓</button>}
      {c.expr && !done && <p className="mu">Helpful: {c.expr}</p>}
      {res && !done && !locked && <p className="mu">Attempt {res.tries}{c.maxTries ? ' of ' + c.maxTries : ''}</p>}
    </section>);
}

export function InfogapLive({ sid, c, joined, status, reveal, run, random }: { random?: boolean; sid: string; c: InfogapContent; joined: Participant[]; status: string; reveal: boolean; run: (f: () => Promise<void>) => Promise<void> }) {
  const [groups, setGroups] = useState<GroupRow[]>([]); const [res, setRes] = useState<Awaited<ReturnType<typeof api.listIgResults>>>([]);
  const load = useCallback(async () => { try { const [g, r] = await Promise.all([api.listGroups(sid), api.listIgResults(sid)]); setGroups(g); setRes(r); } catch { /* keep last */ } }, [sid]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const name = (id: string) => joined.find(p => p.id === id)?.display_name ?? 'left';
  const unpaired = joined.filter(p => !groups.some(g => g.members.some(m => m.participant === p.id)));
  return (
    <section className="card" data-cc="infogap-live">
      <div className="row"><h2 className="grow">Information gap: pairs</h2>
        {status !== 'ended' && <button className="pri" disabled={joined.length < 2} onClick={() => run(async () => { await api.setGroups(sid, strictPairs(joined.map(p => p.id), a => (random === false ? a : shuffled(a)))); await load(); })}>{groups.length ? 'Re-pair everyone' : 'Make pairs'}</button>}
        {status === 'live' && <button onClick={() => run(() => api.setRuntime(sid, { ig_reveal: !reveal }))}>{reveal ? 'Hide answers' : 'Show correct answers to learners'}</button>}</div>
      {joined.length < 2 && <p className="mu">At least two learners must join before pairs can be made.</p>}
      <table><thead><tr><th>Pair</th><th>Learner</th><th>Role</th><th>Result</th></tr></thead><tbody>
        {groups.flatMap(g => g.members.map(m => { const r = res.find(x => x.participant_id === m.participant); return <tr key={m.participant}><td>{g.label}</td><td>{name(m.participant)}</td><td>{roleName(c, m.role as 'A' | 'B')}</td><td>{r ? `${r.ok}/${r.total}${r.done ? ' solved' : r.locked ? ' locked' : ''} · ${r.tries} tr.` : 'not checked'}</td></tr>; }))}</tbody></table>
      {unpaired.length > 0 && groups.length > 0 && <p className="mu">Not paired: {unpaired.map(p => p.display_name).join(', ')}. Re-pair to include them. With an odd number, one learner waits.</p>}
    </section>);
}

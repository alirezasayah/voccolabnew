import { useCallback, useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import type { MyState, Participant } from '../../lib/types';
import { available, progress, type FswContent, type FswRecord } from './model';

const msg = (e: unknown) => ERROR_TEXT[(e as Error).message] ?? (e as Error).message;

export function FswPlay({ sid, st }: { sid: string; st: MyState }) {
  const c = st.session.snapshot.c as unknown as FswContent; const me = st.participant.id;
  const [recs, setRecs] = useState<FswRecord[]>([]); const [people, setPeople] = useState<Participant[]>([]); const [pick, setPick] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { const [r, p] = await Promise.all([api.listFsw(sid), api.listParticipants(sid)]); setRecs(r); setPeople(p.filter(x => x.status === 'joined')); } catch (e) { setErr(msg(e)); } }, [sid]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const name = (id: string | null) => people.find(p => p.id === id)?.display_name ?? '';
  const mine = recs.filter(r => r.finder_id === me), requests = recs.filter(r => r.who_id === me && r.status === 'pending');
  const pr = progress(c, mine), ms = c.missions.filter(m => m.text.trim());
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); setPick(''); await load(); } catch (e) { setErr(msg(e)); } finally { setBusy(false); } };
  const choices = pr.current ? available(c, mine, pr.current, people.filter(p => p.id !== me)) as Participant[] : [];
  const cur = pr.current, curRec = cur ? mine.find(r => r.mission_id === cur.id) : undefined;
  return (
    <section className="card" data-cc="fsw-play">
      {requests.map(r => { const m = c.missions.find(x => x.id === r.mission_id); return (
        <div key={r.id} className="note" style={{ border: '2px solid var(--gold, #FFC857)' }}><b>Confirm for {name(r.finder_id)}</b>
          <p>{name(r.finder_id)} says you {m?.text}. Is that true?</p>
          <div className="row"><button className="pri" disabled={busy} onClick={() => void act(() => api.fswAnswer(r.id, true))}>Yes</button><button disabled={busy} onClick={() => void act(() => api.fswAnswer(r.id, false))}>No</button></div></div>); })}
      {err && <div className="err" role="alert">{err}</div>}
      <h2>{pr.finished ? 'All missions finished' : `Mission ${ms.findIndex(m => m.id === cur?.id) + 1} of ${pr.total}`}</h2>
      <p className="mu">{pr.done} of {pr.total} done{pr.pending ? ` · ${pr.pending} waiting for confirmation` : ''}</p>
      {cur && <>
        <p className="big">Find someone who… {cur.text}</p>{cur.ask && <p className="mu">Ask: “{cur.ask}”</p>}
        {curRec?.status === 'rejected' && <div className="err">That classmate said no. Try someone else.</div>}
        <h3>Who matches?</h3>
        {choices.length ? <div className="row">{choices.map(p => <button key={p.id} className={pick === p.id ? 'pri' : ''} aria-pressed={pick === p.id} onClick={() => setPick(p.id)}>{p.display_name}</button>)}</div> : <p className="mu">No classmates available right now. Wait for more people to join, or skip.</p>}
        <div className="row"><button className="pri" disabled={busy || !pick} onClick={() => void act(() => api.fswRecord(sid, cur.id, pick))}>{c.confirm === 'respondent' ? 'Ask them to confirm →' : 'Record match ✓'}</button><button className="ghost" disabled={busy} onClick={() => void act(() => api.fswSkip(sid, cur.id))}>Skip this mission</button></div></>}
      {!cur && pr.pending > 0 && <p className="note">Waiting for your classmates to confirm on their phones.</p>}
      <h3>Your missions</h3>
      <ul>{ms.map(m => { const r = mine.find(x => x.mission_id === m.id); const label = !r ? 'to do' : r.status === 'rejected' ? 'try again' : r.status === 'skipped' ? 'skipped' : r.status === 'pending' ? 'waiting: ' + name(r.who_id) : name(r.who_id); return <li key={m.id}>…{m.text} <b>{label}</b></li>; })}</ul>
    </section>);
}

export function FswLive({ sid, content, joined }: { sid: string; content: FswContent; joined: Participant[] }) {
  const [recs, setRecs] = useState<FswRecord[]>([]); const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => { try { setRecs(await api.listFsw(sid)); } catch (e) { setErr(msg(e)); } }, [sid]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const rows = joined.map(p => ({ p, pr: progress(content, recs.filter(r => r.finder_id === p.id)) }));
  return (
    <section className="card" data-cc="fsw-live"><h2>Find Someone Who: progress</h2>{err && <div className="err">{err}</div>}
      <p>{rows.filter(r => r.pr.finished).length} of {joined.length} learners have finished.</p>
      <table><thead><tr><th>Learner</th><th>Done</th><th>Waiting</th><th>Skipped</th></tr></thead><tbody>
        {rows.map(({ p, pr }) => <tr key={p.id}><td>{p.display_name}{p.is_simulated && ' (test)'}</td><td>{pr.done}/{pr.total}</td><td>{pr.pending}</td><td>{pr.skipped}</td></tr>)}</tbody></table></section>);
}

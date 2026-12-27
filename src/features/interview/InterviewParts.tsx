import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { shuffled } from '../../engine/groups';
import type { GroupRow, MyState, Participant } from '../../lib/types';
import { pairPlan, questionsFor, type InterviewContent } from './model';

/** Teacher side, shown for Exchange & Interview sessions. Learners talk in the external meeting; this only pairs them and tracks who is with whom. */
export function InterviewLive({ sid, joined, status, run }: { sid: string; joined: Participant[]; status: string; run: (f: () => Promise<void>) => Promise<void> }) {
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const load = () => api.listGroups(sid).then(setGroups).catch(() => undefined);
  useEffect(() => { void load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [sid]);
  const name = (id: string) => joined.find(p => p.id === id)?.display_name ?? 'left';
  const unpaired = joined.filter(p => !groups.some(g => g.members.some(m => m.participant === p.id)));
  return (
    <section className="card" data-cc="interview-live">
      <div className="row"><h2 className="grow">Pairs</h2>
        {status !== 'ended' && <button className="pri" disabled={joined.length < 2} onClick={() => run(async () => { await api.setGroups(sid, pairPlan(joined.map(p => p.id), a => shuffled(a))); await load(); })}>{groups.length ? 'Re-pair everyone' : 'Make pairs'}</button>}</div>
      {joined.length < 2 && <p className="mu">At least two learners must join before pairs can be made.</p>}
      {groups.length === 0 && joined.length >= 2 && <p className="mu">Pairs are random. Learners see their partner as soon as pairs exist.</p>}
      <ul className="list">{groups.map(g => <li key={g.id}><b>{g.label}</b>: {g.members.map(m => `${name(m.participant)} (${m.role})`).join(' · ')}{g.members.length > 2 && <span className="mu"> · group of three</span>}</li>)}</ul>
      {groups.length > 0 && unpaired.length > 0 && <p className="mu">Joined after pairing, not paired yet: {unpaired.map(p => p.display_name).join(', ')}. Re-pair to include them.</p>}
    </section>
  );
}

/** Learner side: your partner, your role, the questions you ask and the ones your partner asks you. */
export function InterviewPlay({ sid, st }: { sid: string; st: MyState }) {
  const [group, setGroup] = useState<GroupRow | null | undefined>(undefined);
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const [gs, ps] = await Promise.all([api.listGroups(sid), api.listParticipants(sid)]);
        if (!live) return;
        setGroup(gs.find(g => g.members.some(m => m.participant === st.participant.id)) ?? null);
        setNames(Object.fromEntries(ps.map(p => [p.id, p.display_name])));
      } catch { if (live) setGroup(g => g ?? null); }
    };
    void load(); const t = setInterval(load, 3000); return () => { live = false; clearInterval(t); };
  }, [sid, st.participant.id]);
  const c = st.session.snapshot.c as unknown as InterviewContent;
  if (group === undefined) return <section className="card center"><p>Loading…</p></section>;
  if (!group) return <section className="card center"><h2>Waiting for your partner</h2><p>Your teacher is making pairs. Stay on this page.</p></section>;
  const me = group.members.find(m => m.participant === st.participant.id)!;
  const others = group.members.filter(m => m.participant !== me.participant).map(m => names[m.participant] ?? 'your partner');
  const q = questionsFor(c, me.role);
  return (
    <section className="card" data-cc="interview-play">
      <h2>{group.members.length > 2 ? 'Your group' : 'Your partner'}: {others.join(' and ')}</h2>
      <p className="mu">You are Partner {me.role}. {s_instr(st)}</p>
      {group.members.length > 2 && <p className="note">You are in a group of three. Take turns so everyone asks and answers. Your teacher can tell you how to rotate.</p>}
      {q.ask.length > 0 && <><h3>You ask</h3><ol>{q.ask.map(i => <li key={i.id}>{i.t}</li>)}</ol></>}
      {q.answer.length > 0 && <><h3>Your partner asks you</h3><ol>{q.answer.map(i => <li key={i.id}>{i.t}</li>)}</ol></>}
      {c.notes && <p className="mu">Tip: note your partner's answers. You may be asked to share them.</p>}
    </section>
  );
}
const s_instr = (st: MyState) => st.session.snapshot.instr;

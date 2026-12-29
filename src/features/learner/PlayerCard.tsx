import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import { AVATARS, BADGES, levelPercent, whatsNew, type Progression } from '../gamify/model';
import { CATS, classRestricted, getDevice, onSoundChange, play, setDevice, test, type Cat } from '../../lib/sound';
import type { MyState } from '../../lib/types';

const seenKey = 'cc_gam_seen'; const avKey = 'cc_avatar';
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* optional */ } } };

/** Header chip (avatar, level) with the player card: avatar choice, Trophy Room and sound settings. Also shows teacher messages and level-up / badge toasts. */
export function PlayerCard({ sid, st, ended }: { sid: string; st: MyState; ended: boolean }) {
  const [open, setOpen] = useState<null | 'card' | 'trophy' | 'sound'>(null); const [prog, setProg] = useState<Progression | null>(null); const [avatar, setAvatar] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null); const [msgs, setMsgs] = useState<{ id: number; kind: string; body: string; private: boolean }[]>([]); const [dismissed, setDismissed] = useState<number[]>([]); const [err, setErr] = useState<string | null>(null);
  const known = useRef<Set<number> | null>(null);
  const me = st.participant.id;
  const loadProg = useCallback(async () => {
    try {
      const p = await api.myProgression(); setProg(p);
      let prev: { level: number; badges: string[] } | null = null; try { prev = JSON.parse(ls.get(seenKey) ?? 'null'); } catch { prev = null; }
      const n = whatsNew(prev, p);
      if (n.levelUp || n.badges.length) { setToast(n.levelUp ? `Level up! You are now ${p.level_name}.` : `New badge: ${BADGES.find(b => b.id === n.badges[0])?.name ?? n.badges[0]}`); play('achievement'); setTimeout(() => setToast(null), 5000); }
      ls.set(seenKey, JSON.stringify({ level: p.level, badges: p.badges }));
    } catch { /* progression is optional */ }
  }, []);
  useEffect(() => { void loadProg(); }, [loadProg, ended]);
  useEffect(() => { const t = setInterval(loadProg, 30000); return () => clearInterval(t); }, [loadProg]);
  useEffect(() => {
    let live = true;
    void api.listParticipants(sid).then(async ps => {
      if (!live) return; const mine = ps.find(p => p.id === me); const stored = ls.get(avKey);
      if (mine?.avatar) setAvatar(mine.avatar); else if (stored && AVATARS.includes(stored)) { try { await api.setAvatar(sid, stored); if (live) setAvatar(stored); } catch { /* keep default */ } }
    }).catch(() => undefined);
    return () => { live = false; };
  }, [sid, me]);
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const m = await api.myMessages(sid); const ids = new Set(m.map(x => x.id));
        if (known.current && m.some(x => !known.current!.has(x.id))) play('class');
        known.current = ids; setMsgs(m);
      } catch { /* keep last */ }
    }, 4000);
    return () => clearInterval(t);
  }, [sid]);
  async function pick(a: string) { setErr(null); try { await api.setAvatar(sid, a); ls.set(avKey, a); setAvatar(a); } catch (e) { setErr(ERROR_TEXT[(e as Error).message] ?? (e as Error).message); } }
  const shown = msgs.filter(m => !dismissed.includes(m.id)).slice(0, 2);
  return (
    <>
      <button className="pill chip" aria-label="Open player card" data-cc="player-chip" onClick={() => setOpen(open ? null : 'card')}>{avatar ?? '🙂'} {prog ? `Lv ${prog.level}` : ''}</button>
      {toast && <div className="toastbar" role="status" data-cc="toast">{toast}</div>}
      {shown.map(m => <div key={m.id} className={'note msg ' + m.kind} role="status" data-cc="teacher-message"><b>{m.private ? 'From your teacher (only you)' : 'Teacher'}:</b> {m.body} <button className="ghost" onClick={() => setDismissed(d => [...d, m.id])}>OK</button></div>)}
      {open && (
        <section className="card" data-cc="player-card">
          <div className="row"><div className="big" aria-hidden>{avatar ?? '🙂'}</div><div className="grow"><b>{st.participant.display_name}</b>{prog && <div className="mu">Level {prog.level} · {prog.level_name}</div>}</div><button className="ghost" onClick={() => setOpen(null)}>Close</button></div>
          <div className="row"><button className={open === 'card' ? 'pri' : ''} onClick={() => setOpen('card')}>Avatar</button><button className={open === 'trophy' ? 'pri' : ''} onClick={() => setOpen('trophy')}>Trophy Room</button><button className={open === 'sound' ? 'pri' : ''} onClick={() => setOpen('sound')}>Sound settings</button></div>
          {open === 'card' && <><p className="mu">Pick your avatar. Your classmates and teacher see it next to your name.</p><div className="avgrid">{AVATARS.map(a => <button key={a} className={'avb' + (a === avatar ? ' sel' : '')} aria-label={'Avatar ' + a} onClick={() => void pick(a)}>{a}</button>)}</div>{err && <div className="err">{err}</div>}</>}
          {open === 'trophy' && <Trophy prog={prog} />}
          {open === 'sound' && <SoundSettings />}
        </section>)}
    </>);
}

function Trophy({ prog }: { prog: Progression | null }) {
  if (!prog) return <p className="mu">Loading…</p>;
  const earned = BADGES.filter(b => prog.badges.includes(b.id)), locked = BADGES.filter(b => !prog.badges.includes(b.id));
  return (
    <div data-cc="trophy-room"><h3>Level {prog.level}: {prog.level_name}</h3>
      <div className="bar"><div style={{ width: levelPercent(prog) + '%' }} /></div>
      <p className="mu">{prog.next_at === null ? 'Progression complete.' : `${prog.lifetime} of ${prog.next_at} coins to the next level.`} Lifetime coins {prog.lifetime} · balance {prog.balance}. Progress belongs to this phone and browser.</p>
      <h3>Badges {earned.length} / {BADGES.length}</h3>
      <div className="badgegrid">{earned.map(b => <div key={b.id} className="bdg on"><span>{b.icon}</span><b>{b.name}</b><small>{b.how}</small></div>)}{locked.map(b => <div key={b.id} className="bdg off"><span>🔒</span><b>{b.name}</b><small>{b.how}</small></div>)}</div>
    </div>);
}

function SoundSettings() {
  const [d, setD] = useState(getDevice()); const [, tick] = useState(0);
  useEffect(() => onSoundChange(() => { setD({ ...getDevice() }); tick(x => x + 1); }), []);
  const save = (n: typeof d) => { setD(n); setDevice(n); };
  return (
    <div data-cc="sound-settings">{classRestricted() && <div className="note">Your teacher has limited some sounds for the class. You can always turn them down further.</div>}
      <label className="check"><input type="checkbox" checked={d.muted} onChange={e => save({ ...d, muted: e.target.checked })} />Mute all</label>
      <label>Master volume<input type="range" min={0} max={100} value={Math.round(d.master * 100)} onChange={e => save({ ...d, master: +e.target.value / 100 })} /></label>
      {CATS.filter(c => c.id !== 'timer').map(c => (
        <div className="row" key={c.id}><label className="check grow"><input type="checkbox" checked={d.cats[c.id as Cat].on} onChange={e => save({ ...d, cats: { ...d.cats, [c.id]: { ...d.cats[c.id as Cat], on: e.target.checked } } })} />{c.name}</label>
          <input type="range" aria-label={c.name + ' volume'} min={0} max={100} value={Math.round(d.cats[c.id as Cat].vol * 100)} onChange={e => save({ ...d, cats: { ...d.cats, [c.id]: { ...d.cats[c.id as Cat], vol: +e.target.value / 100 } } })} />
          <button onClick={() => test(c.id as Cat)}>Test</button></div>))}
      <p className="mu">Sounds start after your first tap. Timer warnings play on the teacher's computer.</p>
    </div>);
}

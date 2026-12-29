import { useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import { CORRECTIVE, POSITIVE } from '../gamify/model';
import { CATS, getDevice, setTeacherTimerSound, teacherTimerSound, type Cat, type ClassSound } from '../../lib/sound';
import type { Participant, Session } from '../../lib/types';

/** Live class controls: pause, announce, feedback to the class or one learner, timer, ranking visibility and class sound limits. Feedback never changes points. */
export function ControlCentre({ s, joined, target, setTarget, run }: { s: Session; joined: Participant[]; target: string | null; setTarget: (id: string | null) => void; run: (fn: () => Promise<void>) => Promise<void> }) {
  const [text, setText] = useState(''); const [note, setNote] = useState<string | null>(null); const [beep, setBeep] = useState(teacherTimerSound());
  const live = s.status === 'live'; const ended = s.status === 'ended'; const isQuiz = s.family === 'answer_check'; const paused = !!s.runtime?.paused;
  const snd = (s.runtime?.sound ?? {}) as ClassSound; const off = new Set<Cat>(snd.off ?? []); const ranking = s.settings?.set?.lb !== false;
  const who = target ? joined.find(p => p.id === target)?.display_name ?? 'learner' : null;
  useEffect(() => { if (target && !joined.some(p => p.id === target)) setTarget(null); }, [target, joined, setTarget]);
  const send = (kind: 'announce' | 'positive' | 'corrective' | 'custom', body: string, to: string | null) => run(async () => {
    try { await api.sendMessage(s.id, to, kind, body); setNote(to ? `Sent to ${who}.` : 'Sent to the class.'); setText(''); } catch (e) { throw new Error(ERROR_TEXT[(e as Error).message] ?? (e as Error).message); }
  });
  const setSound = (p: Partial<ClassSound>) => run(() => api.setRuntime(s.id, { sound: { all: snd.all === true, off: [...off], max: snd.max ?? 1, ...p } }));
  void getDevice;
  return (
    <section className="card" data-cc="control-centre"><h2>Class control</h2>
      <div className="row">
        <button disabled={!live} data-cc="pause" onClick={() => run(() => api.setRuntime(s.id, { paused: !paused }))}>{paused ? '▶ Resume class' : '⏸ Pause class'}</button>
        {isQuiz && live && s.q_state === 'open' && <><button onClick={() => run(() => api.adjustTimer(s.id, -60))}>Timer −1 min</button><button onClick={() => run(() => api.adjustTimer(s.id, 60))}>Timer +1 min</button></>}
        {isQuiz && !ended && <label className="check"><input type="checkbox" checked={ranking} onChange={e => run(() => api.setRankingVisible(s.id, e.target.checked))} />Show ranking to learners</label>}
        <label className="check"><input type="checkbox" checked={beep} onChange={e => { setBeep(e.target.checked); setTeacherTimerSound(e.target.checked); }} />Timer beeps on this computer</label>
      </div>
      {paused && <p className="mu">Paused: phones show a pause screen. Moves already in flight are still recorded.</p>}
      {!ranking && isQuiz && <p className="mu">Ranking is hidden from learners. You still see everyone.</p>}
      <h3>Send to {who ? <b>{who}</b> : 'the whole class'} {target && <button className="ghost" onClick={() => setTarget(null)}>Whole class</button>}</h3>
      <div className="row wrap">{POSITIVE.map(t => <button key={t} disabled={ended} className="sm" onClick={() => send('positive', t, target)}>👍 {t}</button>)}</div>
      <div className="row wrap">{CORRECTIVE.map(t => <button key={t} disabled={ended} className="sm" onClick={() => send('corrective', t, target)}>✏️ {t}</button>)}</div>
      <form className="row" onSubmit={e => { e.preventDefault(); if (text.trim()) void send(target ? 'custom' : 'announce', text, target); }}>
        <input className="grow" aria-label="Message" value={text} maxLength={200} placeholder={target ? `Write to ${who}` : 'Announce to the class'} onChange={e => setText(e.target.value)} />
        <button className="pri" disabled={ended || !text.trim()}>{target ? 'Send' : 'Announce'}</button></form>
      {note && <p className="mu" role="status">{note} Messages do not change points.</p>}
      <details><summary>Class sound limits</summary>
        <p className="mu">These limits apply to learner phones. Learners can still turn sounds down further.</p>
        <label className="check"><input type="checkbox" checked={snd.all === true} onChange={e => setSound({ all: e.target.checked })} />Silence all class sounds</label>
        {CATS.filter(c => c.id !== 'timer').map(c => <label key={c.id} className="check"><input type="checkbox" checked={!off.has(c.id)} onChange={e => { const n = new Set(off); if (e.target.checked) n.delete(c.id); else n.add(c.id); void setSound({ off: [...n] }); }} />{c.name}</label>)}
        <label>Volume ceiling<select value={String(snd.max ?? 1)} onChange={e => setSound({ max: +e.target.value })}><option value="1">100%</option><option value="0.6">60%</option><option value="0.3">30%</option></select></label>
      </details>
    </section>);
}

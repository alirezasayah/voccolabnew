import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { Question, QType } from '../../engine/types';
import { LevelSelect } from './BasicsExtras';
import { PreEditor } from '../pre/PreParts';

type Doc = { title: string; instr: string; level?: string; mode: string; set: { mode: string; timer: number; fb: string; lb: boolean; bonus: number; rew: number[] }; pm: Record<string, unknown>; cap: Record<string, unknown>; c: { qs: Question[] } };
const uid = (p: string) => p + Math.random().toString(36).slice(2, 10);
const blank = (): Doc => ({ title: '', instr: 'Answer each question.', mode: 'solo', set: { mode: 'timed', timer: 30, fb: 'teacher', lb: true, bonus: 0, rew: [30, 20, 10] }, pm: {}, cap: {}, c: { qs: [newQ('mc')] } });
function newQ(type: QType): Question {
  const base = { id: uid('q'), type, text: '', pts: 10, expl: '' } as Question;
  if (type === 'mc' || type === 'ms') return { ...base, opts: [{ id: uid('o'), t: '' }, { id: uid('o'), t: '' }], correct: [] };
  if (type === 'tf') return { ...base, tf: true };
  if (type === 'sa') return { ...base, accepted: [''], cs: false };
  return { ...base, blanks: [{ id: uid('b'), acc: '' }], cs: false };
}
const TYPES: [QType, string][] = [['mc', 'Multiple choice'], ['ms', 'Select all that apply'], ['tf', 'True / False'], ['sa', 'Short answer'], ['sc', 'Sentence completion']];

export function QuizEditor() {
  const { id } = useParams(); const nav = useNavigate();
  const [doc, setDoc] = useState<Doc | null>(id === 'new' ? blank() : null);
  const [version, setVersion] = useState(0); const [aid, setAid] = useState<string | null>(id === 'new' ? null : id ?? null);
  const [issues, setIssues] = useState<string[]>([]); const [err, setErr] = useState<string | null>(null); const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id === 'new' || !id) return;
    api.listActivities().then(async list => { const a = list.find(x => x.id === id); if (!a) throw new Error('Activity not found'); setVersion(a.current_version); setDoc(await api.getActivityContent(id, a.current_version) as Doc); }).catch(e => setErr(e.message));
  }, [id]);
  if (err) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher">Back</Link></main>;
  if (!doc) return <main className="wrap">Loading…</main>;
  const classPm = ((doc.pm as any)?.class ?? { pick: 'all', scoring: true }) as { pick?: string; scoring?: boolean }; const capReward = ((doc.cap as any)?.reward ?? {}) as { on?: boolean; participation?: number };
  const upd = (f: (d: Doc) => void) => setDoc(d => { const n = structuredClone(d!); f(n); return n; });
  async function save(ready: boolean) {
    setBusy(true); setSaved(null); setIssues([]);
    try {
      const r = await api.saveActivity(aid, 'answer_check', 'quiz', doc, ready);
      if (!r.saved) { setIssues(r.issues); return; }
      setAid(r.activity_id!); setVersion(r.version!); setSaved(ready ? `Saved as Ready (version ${r.version}).` : `Draft saved (version ${r.version}).` + (r.issues.length ? ' Not ready yet: ' + r.issues.join('; ') : ''));
      if (id === 'new') nav('/teacher/activity/' + r.activity_id, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher">← Library</Link><h1 className="grow">Answer &amp; Check quiz</h1><span className="mu">{version ? 'v' + version : 'new'}</span></header>
      <section className="card">
        <label>Title<input value={doc.title} maxLength={160} onChange={e => upd(d => { d.title = e.target.value; })} /></label>
        <label>Student instructions<textarea rows={2} value={doc.instr} onChange={e => upd(d => { d.instr = e.target.value; })} /></label>
        <div className="row">
          <label>Competition mode<select value={doc.set.mode} onChange={e => upd(d => { d.set.mode = e.target.value; })}><option value="speed">Speed: first correct answer wins</option><option value="first3">First 3 earn reward points</option><option value="timed">Timed: everyone answers before the timer</option><option value="free">Free: each learner at their own pace</option></select></label>
          {doc.set.mode !== 'free' && <label>Seconds per question<input type="number" min={0} value={doc.set.timer} onChange={e => upd(d => { d.set.timer = +e.target.value; })} /></label>}
          {doc.set.mode === 'speed' && <label>Speed bonus<input type="number" min={0} value={doc.set.bonus} onChange={e => upd(d => { d.set.bonus = +e.target.value; })} /></label>}
          {doc.set.mode === 'first3' && [0, 1, 2].map(i => <label key={i}>Reward {i + 1}<input type="number" min={0} value={doc.set.rew[i]} onChange={e => upd(d => { d.set.rew[i] = +e.target.value; })} /></label>)}
          <label>Feedback<select value={doc.set.fb} onChange={e => upd(d => { d.set.fb = e.target.value; })}><option value="teacher">Teacher reveals</option><option value="auto">Automatic</option></select></label>
          <label className="check"><input type="checkbox" checked={doc.set.lb} onChange={e => upd(d => { d.set.lb = e.target.checked; })} />Show leaderboard to learners</label>
        </div>
        <LevelSelect doc={doc as any} upd={upd as never} />
      </section>
      <section className="card" data-cc="who-for">
        <h2>Who is it for?</h2>
        <div className="chips" role="radiogroup" aria-label="Who is it for">
          {([['solo', 'Individual', true, ''], ['pair', 'Pairs', false, 'Pair quizzes are not available yet'], ['group', 'Groups', false, 'Group quizzes are not available yet'], ['class', 'Whole class', true, '']] as [string, string, boolean, string][]).map(([v, l, on, why]) =>
            <button key={v} className={'chipb ' + (doc.mode === v ? 'on' : '')} aria-pressed={doc.mode === v} disabled={!on} title={why || undefined} onClick={() => upd(d => { d.mode = v; })}>{l}</button>)}</div>
        <p className="mu">{doc.mode === 'class' ? 'The teacher leads and one learner answers for the whole class, or everyone answers together.' : 'Each learner answers on their own phone. Competition settings are above.'} Greyed-out options do not suit quizzes yet.</p>
        {doc.mode === 'class' && <>
          <label>Who answers?</label>
          <div className="chips" role="radiogroup" aria-label="Who answers">{([['all', 'Whole class answers'], ['random', 'Random learner'], ['teacher', 'I choose a learner']] as const).map(([v, l]) =>
            <button key={v} className={'chipb ' + (classPm.pick === v ? 'on' : '')} aria-pressed={classPm.pick === v} onClick={() => upd(d => { const pm = (d.pm ??= {}) as Record<string, any>; pm.class = { ...(pm.class ?? {}), pick: v }; })}>{l}</button>)}</div>
          <label className="check"><input type="checkbox" checked={classPm.scoring !== false} onChange={e => upd(d => { const pm = (d.pm ??= {}) as Record<string, any>; pm.class = { ...(pm.class ?? {}), scoring: e.target.checked }; })} />Give points (otherwise no scoring)</label></>}
        <label>Extra instructions for this mode (shown to learners as a card if instructions are on)<textarea rows={2} value={String((doc.pm as any)?.[doc.mode]?.note ?? '')} onChange={e => upd(d => { const pm = (d.pm ??= {}) as Record<string, any>; pm[d.mode] = { ...(pm[d.mode] ?? {}), note: e.target.value }; })} /></label>
      </section>
      <section className="card" data-cc="rewards-shuffle">
        <h2>Points and variety</h2>
        <label className="check"><input type="checkbox" checked={!!capReward.on} onChange={e => upd(d => { const cap = (d.cap ??= {}) as Record<string, any>; cap.reward = { ...(cap.reward ?? {}), on: e.target.checked }; })} />Give coins just for answering (participation)</label>
        {capReward.on && <label>Coins for every answer<input type="number" min={0} max={100} value={capReward.participation ?? 0} onChange={e => upd(d => { const cap = (d.cap ??= {}) as Record<string, any>; cap.reward = { ...(cap.reward ?? {}), participation: Math.max(0, Math.min(100, +e.target.value || 0)) }; })} /></label>}
        <label className="check"><input type="checkbox" checked={!!(doc.cap as any)?.rand?.options} onChange={e => upd(d => { const cap = (d.cap ??= {}) as Record<string, any>; cap.rand = { ...(cap.rand ?? {}), options: e.target.checked }; })} />Shuffle the answer options for each learner</label>
      </section>
      {doc.c.qs.map((q, qi) => (
        <section className="card" key={q.id}>
          <div className="row"><b className="grow">Question {qi + 1}</b>
            <button disabled={qi === 0} onClick={() => upd(d => { const [x] = d.c.qs.splice(qi, 1); d.c.qs.splice(qi - 1, 0, x); })}>↑</button>
            <button disabled={qi === doc.c.qs.length - 1} onClick={() => upd(d => { const [x] = d.c.qs.splice(qi, 1); d.c.qs.splice(qi + 1, 0, x); })}>↓</button>
            <button className="ghost" disabled={doc.c.qs.length === 1} onClick={() => upd(d => { d.c.qs.splice(qi, 1); })}>Delete</button></div>
          <div className="row">
            <label>Type<select value={q.type} onChange={e => upd(d => { d.c.qs[qi] = { ...newQ(e.target.value as QType), id: q.id, text: q.text, pts: q.pts }; })}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label>Points<input type="number" min={0} value={q.pts} onChange={e => upd(d => { d.c.qs[qi].pts = +e.target.value; })} /></label></div>
          {q.type !== 'sc' && <label>Question<textarea rows={2} value={q.text} onChange={e => upd(d => { d.c.qs[qi].text = e.target.value; })} /></label>}
          {(q.type === 'mc' || q.type === 'ms') && <div>{q.opts!.map((o, oi) => (
            <div className="row" key={o.id}>
              <input type={q.type === 'mc' ? 'radio' : 'checkbox'} name={q.id} aria-label={'Correct: option ' + (oi + 1)} checked={q.correct!.includes(o.id)}
                onChange={e => upd(d => { const c = d.c.qs[qi]; c.correct = q.type === 'mc' ? [o.id] : e.target.checked ? [...c.correct!, o.id] : c.correct!.filter(x => x !== o.id); })} />
              <input className="grow" placeholder={'Option ' + (oi + 1)} value={o.t} onChange={e => upd(d => { d.c.qs[qi].opts![oi].t = e.target.value; })} />
              <button className="ghost" disabled={q.opts!.length <= 2} onClick={() => upd(d => { const c = d.c.qs[qi]; c.opts!.splice(oi, 1); c.correct = c.correct!.filter(x => x !== o.id); })}>✕</button></div>))}
            <button onClick={() => upd(d => { d.c.qs[qi].opts!.push({ id: uid('o'), t: '' }); })}>+ Option</button></div>}
          {q.type === 'tf' && <label>Correct answer<select value={String(q.tf)} onChange={e => upd(d => { d.c.qs[qi].tf = e.target.value === 'true'; })}><option value="true">True</option><option value="false">False</option></select></label>}
          {q.type === 'sa' && <label>Accepted answers (one per line; the first is the main answer)<textarea rows={3} value={q.accepted!.join('\n')} onChange={e => upd(d => { d.c.qs[qi].accepted = e.target.value.split('\n'); })} /></label>}
          {q.type === 'sc' && <div>{q.blanks!.map((b, bi) => <label key={b.id}>Blank {bi + 1}: accepted answers separated by |<input value={b.acc} onChange={e => upd(d => { d.c.qs[qi].blanks![bi].acc = e.target.value; })} /></label>)}
            <button onClick={() => upd(d => { d.c.qs[qi].blanks!.push({ id: uid('b'), acc: '' }); })}>+ Blank</button></div>}
          <label>Explanation (shown after the answer is revealed)<input value={q.expl ?? ''} onChange={e => upd(d => { d.c.qs[qi].expl = e.target.value; })} /></label>
        </section>))}
      <div className="row"><button onClick={() => upd(d => { d.c.qs.push(newQ('mc')); })}>+ Add question</button></div>
      <PreEditor doc={{ ...(doc as any), fam: 'answer_check', fmt: 'quiz' }} upd={upd as never} />
      {issues.length > 0 && <div className="err" role="alert"><b>Fix these before marking Ready:</b><ul>{issues.map(i => <li key={i}>{i}</li>)}</ul></div>}
      {saved && <div className="note">{saved}</div>}
      <footer className="row sticky"><button disabled={busy} onClick={() => save(false)}>Save draft</button><button className="pri" disabled={busy} onClick={() => save(true)}>Save &amp; mark Ready</button></footer>
    </main>
  );
}

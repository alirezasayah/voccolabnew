import { useState } from 'react';
import { defaultCards, instCards, preOf, tok, type CardSource, type PreCard, type PreDoc } from './model';

const Clip = () => <svg viewBox="0 0 100 100" width={96} height={96} aria-hidden="true"><rect x="22" y="14" width="56" height="76" rx="8" fill="#813FFF" /><rect x="30" y="24" width="40" height="60" rx="4" fill="#fff" /><rect x="38" y="8" width="24" height="12" rx="4" fill="#FFC857" /><path d="M36 40l4 4 7-8M36 58l4 4 7-8" stroke="#1FA971" strokeWidth="3.5" fill="none" strokeLinecap="round" /><path d="M52 41h12M52 59h12" stroke="#B9C3EE" strokeWidth="4" strokeLinecap="round" /></svg>;

/** One instruction card, as the prototype draws it. */
export function PreSlide({ card, index, vars }: { card: PreCard; index: number; vars: { name?: string; partner?: string; group?: string } }) {
  const lines = tok(card.text, vars).split('\n').filter(x => x.trim());
  return (
    <div className="isl" data-cc="pre-slide">{index === 0 && <div className="iart"><Clip /></div>}<h3 className="ih">{tok(card.title, vars)}</h3>
      {lines.length > 1 ? lines.map((l, i) => <div key={i} className="ir"><span className="ic">•</span>{l}</div>) : lines.length ? <div className="ip">{lines[0]}</div> : null}</div>
  );
}

/** Student view of the instruction stage. Teacher-paced: follows `at`. Learner-paced: the learner moves with Back/Next. */
export function PreLearner({ src, at, learnerPaced, vars, onReady }: { src: CardSource; at: number; learnerPaced: boolean; vars: { name?: string; partner?: string; group?: string }; onReady?: () => void }) {
  const cards = instCards(src); const [mine, setMine] = useState(0); const [ready, setReady] = useState(false);
  const i = Math.min(learnerPaced ? mine : at, cards.length - 1);
  return (
    <div data-cc="pre-learner"><div className="pill" style={{ margin: '0 auto 10px', display: 'table' }}>Instructions {i + 1}/{cards.length}</div>
      <PreSlide card={cards[i]} index={i} vars={vars} />
      <div className="dots" role="img" aria-label={`Card ${i + 1} of ${cards.length}`} style={{ margin: '12px 0' }}>{cards.map((c, k) => <span key={c.id} className={k === i ? 'on' : ''} />)}</div>
      {learnerPaced ? <div className="row"><button className="pb sec" disabled={i === 0} onClick={() => setMine(Math.max(0, i - 1))}>← Back</button>{i < cards.length - 1 ? <button className="pb" onClick={() => setMine(i + 1)}>Next →</button> : ready ? <div className="hint">Waiting for your teacher to start…</div> : <button className="pb" onClick={() => { setReady(true); onReady?.(); }}>I'm ready</button>}</div>
        : <div className="hint">Your teacher is guiding the class.</div>}</div>
  );
}

/** Teacher: slides on the big screen with Previous / Next / Start activity. */
export function PreTeacher({ src, at, onMove, onStart, busy }: { src: CardSource; at: number; onMove: (i: number) => void; onStart: () => void; busy: boolean }) {
  const cards = instCards(src); const i = Math.min(at, cards.length - 1);
  return (
    <section className="card" data-cc="pre-teacher"><h2>Instructions</h2>
      <div style={{ background: '#171321', borderRadius: 18, padding: 16 }}><div className="pill" style={{ margin: '0 auto 10px', display: 'table' }}>Instructions {i + 1}/{cards.length}</div><PreSlide card={cards[i]} index={i} vars={{}} /></div>
      <div className="row" style={{ marginTop: 10 }}><b>Slide {i + 1} / {cards.length}</b><button disabled={busy || i === 0} onClick={() => onMove(i - 1)}>← Previous</button>{i < cards.length - 1 && <button className="nv" disabled={busy} onClick={() => onMove(i + 1)}>Next →</button>}<button className="pri" disabled={busy} onClick={onStart}>Start activity ▶</button></div>
      <p className="mu">Learners see the same card on their phones. Press Start activity when everyone is ready.</p></section>
  );
}

/** Editor section "Before the activity". Works on any activity document that has an optional `pre`. */
export function PreEditor({ doc, upd }: { doc: CardSource; upd: (f: (d: { pre?: Partial<PreDoc> }) => void) => void }) {
  const p = preOf(doc).inst; const set = (f: (x: ReturnType<typeof preOf>['inst']) => void) => upd(d => { const cur = preOf(d); f(cur.inst); d.pre = cur; });
  const custom = Array.isArray(p.cards) && p.cards.length > 0; const cards = custom ? p.cards! : defaultCards(doc); const [prev, setPrev] = useState(0);
  const all = instCards(doc); const pi = Math.min(prev, all.length - 1);
  return (
    <section className="card" data-cc="pre-editor"><div className="row"><h2 className="grow">Before the activity</h2><label className="check"><input type="checkbox" checked={p.on} onChange={e => set(x => { x.on = e.target.checked; })} />Show instructions before starting</label></div>
      {p.on && <>
        <label>Who moves through the instructions?</label>
        <div className="chips" role="radiogroup">{(['teacher', 'learner'] as const).map(v => <button key={v} className={'chipb ' + (p.ctl === v ? 'on' : '')} aria-pressed={p.ctl === v} onClick={() => set(x => { x.ctl = v; })}>{v === 'teacher' ? 'Teacher controls' : 'Learners control'}</button>)}</div>
        <div className="mu">{p.ctl === 'teacher' ? 'Every learner sees the same card and you go forward and back.' : 'Each learner moves through the cards at their own pace; you press Start activity when the class is ready.'}</div>
        {!custom && <><label>Short explanation (defaults to the instructions above)</label><textarea rows={2} value={p.explain} onChange={e => set(x => { x.explain = e.target.value; })} />
          <label>What learners need to do</label><input value={p.todo} onChange={e => set(x => { x.todo = e.target.value; })} placeholder="e.g. Read each question and choose the best answer." />
          <div className="row"><div className="grow"><label>Work type</label><select value={p.work} onChange={e => set(x => { x.work = e.target.value as typeof p.work; })}><option value="">Automatic</option><option value="individual">On their own</option><option value="pair">With a partner</option><option value="group">In a small group</option></select></div>
            <div className="grow"><label>Duration shown to learners</label><input value={p.duration} onChange={e => set(x => { x.duration = e.target.value; })} placeholder="e.g. About 6 minutes" /></div></div>
          <label>Additional guidance (optional, becomes its own card)</label><textarea rows={2} value={p.extra} onChange={e => set(x => { x.extra = e.target.value; })} /></>}
        <div className="row" style={{ marginTop: 8 }}>{!custom ? <button className="sm" onClick={() => set(x => { x.cards = defaultCards(doc); })}>Edit as individual cards</button> : <button className="sm ghost" onClick={() => set(x => { x.cards = undefined; })}>Back to automatic cards</button>}</div>
        {custom && cards.map((c, i) => <div key={c.id} className="qa open"><div className="qh"><span className="num">{i + 1}</span><span className="t">{c.title || <i className="mu">Untitled card</i>}</span><span className="row">
          <button className="sm" disabled={i === 0} onClick={() => set(x => { const a = x.cards!; [a[i - 1], a[i]] = [a[i], a[i - 1]]; })}>↑</button><button className="sm" disabled={i === cards.length - 1} onClick={() => set(x => { const a = x.cards!; [a[i + 1], a[i]] = [a[i], a[i + 1]]; })}>↓</button>
          <button className="sm" onClick={() => set(x => { x.cards!.splice(i + 1, 0, { ...c, id: 'k' + Date.now().toString(36) }); })}>Duplicate</button><button className="sm" onClick={() => set(x => { x.cards!.splice(i, 1); })}>Delete</button></span></div>
          <div className="qb"><label>Title</label><input value={c.title} onChange={e => set(x => { x.cards![i].title = e.target.value; })} /><label>Text (one line per point; {'{partner}'} and {'{group}'} show each learner their own)</label><textarea rows={3} value={c.text} onChange={e => set(x => { x.cards![i].text = e.target.value; })} /></div></div>)}
        {custom && <button className="sm" onClick={() => set(x => { x.cards!.push({ id: 'k' + Date.now().toString(36), title: '', text: '' }); })}>+ Add card</button>}
        <label>Preview: what a learner sees</label><div className="row"><button className="sm" disabled={pi === 0} onClick={() => setPrev(pi - 1)}>← Card</button><span className="mu">Card {pi + 1} of {all.length}</span><button className="sm" disabled={pi >= all.length - 1} onClick={() => setPrev(pi + 1)}>Card →</button></div>
        <div style={{ background: '#171321', borderRadius: 18, padding: 14, maxWidth: 360 }}><PreSlide card={all[pi]} index={pi} vars={{}} /></div></>}
    </section>
  );
}

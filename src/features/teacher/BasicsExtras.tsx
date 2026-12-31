type D = Record<string, any>;
const LEVELS = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** CEFR level, optional. Shown in the basics of every editor like in the prototype. */
export function LevelSelect({ doc, upd }: { doc: D; upd: (f: (d: any) => void) => void }) {
  return <label>CEFR level (optional)
    <select value={doc.level ?? ''} onChange={e => upd(d => { if (e.target.value) d.level = e.target.value; else delete d.level; })}>
      {LEVELS.map(l => <option key={l} value={l}>{l || 'Not set'}</option>)}</select></label>;
}

/** "Who is it for?" for pair activities: the mode chips (only the supported one is on), pairing and the extra-instructions note. */
export function PairingSection({ doc, upd, what }: { doc: D; upd: (f: (d: any) => void) => void; what: string }) {
  const pair = (doc.pm?.pair ?? {}) as { assign?: string; random?: boolean; note?: string };
  const setPair = (patch: Record<string, unknown>) => upd(d => { d.pm ??= {}; d.pm.pair = { ...(d.pm.pair ?? {}), ...patch }; });
  return <section className="card" data-cc="who-for">
    <h2>Who is it for?</h2>
    <div className="chips" role="group" aria-label="Who is it for">
      {([['Solo work', false], ['Pair work', true], ['Group work', false], ['Class activity', false]] as [string, boolean][]).map(([l, on]) =>
        <button key={l} type="button" className={'chipb ' + (on ? 'on' : '')} aria-pressed={on} disabled={!on} title={on ? undefined : `${what} works in pairs`}>{l}</button>)}</div>
    <p className="mu">Each learner works with one partner. Greyed-out options do not suit this activity (hover to see why).</p>
    <label>Pairing</label>
    <div className="chips" role="group" aria-label="Pairing">
      <button type="button" className="chipb on" aria-pressed>Automatic</button>
      <button type="button" className="chipb" disabled title="Choosing pairs by hand is not built yet">I choose the pairs</button></div>
    <label className="check"><input type="checkbox" checked={pair.random !== false} onChange={e => setPair({ random: e.target.checked })} />Random partners (otherwise in the order learners joined)</label>
    <label>Extra instructions for this mode (shown to learners as a card, if instructions are on)
      <textarea rows={2} value={pair.note ?? ''} onChange={e => setPair({ note: e.target.value })} /></label>
  </section>;
}

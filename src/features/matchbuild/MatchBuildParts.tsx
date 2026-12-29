import { useCallback, useEffect, useState } from 'react';
import { api, ERROR_TEXT } from '../../lib/api';
import { shuffled } from '../../engine/groups';
import type { GroupRow, MyState, Participant } from '../../lib/types';
import { clock, makeTeams, MB_FORMATS, type MbContent, type MbFormat, type MbState, type MbView } from './model';

const msg = (e: unknown) => ERROR_TEXT[(e as Error).message] ?? (e as Error).message;
type Item = { id: string; t?: string; a?: string; b?: string; ch?: string[] };

export function MatchBuildPlay({ sid, st }: { sid: string; st: MyState }) {
  const c = st.session.snapshot.c as unknown as MbContent & Record<string, any>; const f = st.session.format as MbFormat;
  const [s, setS] = useState<MbState | null | undefined>(undefined); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [now, setNow] = useState(0);
  const apply = (v: MbView) => { setS(v.state); setNow(Date.now()); };
  const load = useCallback(async () => { try { apply(await api.mbOpen(sid)); } catch (e) { setErr(msg(e)); } }, [sid]);
  useEffect(() => { void load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  const [tick, setTick] = useState(0); useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 1000); return () => clearInterval(t); }, []);
  const [t0, setT0] = useState(0); useEffect(() => { setT0(Date.now()); }, [s?.left]);
  const act = async (fn: () => Promise<MbView>) => { setBusy(true); setErr(null); try { apply(await fn()); } catch (e) { setErr(msg(e)); } finally { setBusy(false); } };
  if (s === undefined) return <section className="card center"><p>Loading…</p></section>;
  if (s === null) return <section className="card center"><p>{err ?? 'Getting your board ready…'}</p></section>;
  void tick; void now;
  const left = s.left === null ? null : Math.max(0, Math.round(s.left - (Date.now() - t0) / 1000)); const p = s.pub;
  const head = (
    <div className="row">{c.time > 0 && left !== null && <span className="pill" data-cc="mb-timer">⏱ {clock(left)}</span>}
      <span className="pill">{s.points} pts</span>{st.session.mode === 'group' && <span className="pill">Team board</span>}</div>);
  const end = s.done ? <div className="note" data-cc="mb-done"><b>Finished!</b> {s.points} points{s.bonus > 0 ? ` (including ${s.bonus} for speed)` : ''}.</div>
    : s.out ? <div className="err" data-cc="mb-out">This round is over. {p.reveal ? '' : ''}Well done for trying.</div> : null;
  const live = !s.done && !s.out;
  const fb = p.msg ? <div className={p.ok ? 'note' : 'err'} role="status">{p.msg}</div> : null;
  return (
    <section className="card" data-cc={'mb-' + f}>{head}
      {f === 'mpairs' && <PairsBoard c={c} p={p} live={live} busy={busy} onCheck={l => act(() => api.mbCheckPairs(sid, l))} />}
      {f === 'domino' && <DominoBoard c={c} p={p} live={live} busy={busy} onPlace={t => act(() => api.mbPlaceTile(sid, t))} />}
      {f === 'sbuild' && <SentenceBoard c={c} p={p} live={live} busy={busy} onCheck={(i, sl) => act(() => api.mbCheckSentence(sid, i, sl))} onNext={() => act(() => api.mbNextSentence(sid))} />}
      {f === 'sortit' && <SortBoard c={c} p={p} live={live} busy={busy} onSort={(i, k) => act(() => api.mbSort(sid, i, k))} />}
      {f === 'memory' && <MemoryBoard p={p} live={live} busy={busy} onFlip={i => act(() => api.mbFlip(sid, i))} />}
      {fb}{err && <div className="err">{err}</div>}{end}
    </section>);
}

function PairsBoard({ c, p, live, busy, onCheck }: { c: any; p: any; live: boolean; busy: boolean; onCheck: (l: Record<string, string>) => void }) {
  const [pend, setPend] = useState<Record<string, string>>({}); const [sel, setSel] = useState<string | null>(null);
  const done: { l: string; r: string }[] = p.done ?? []; const dl = new Set(done.map(d => d.l)), dr = new Set(done.map(d => d.r));
  const left: Item[] = c.left, right: Item[] = c.right; const textOf = (a: Item[], id: string) => a.find(x => x.id === id)?.t ?? '';
  const linkedR = new Set(Object.values(pend)); const bad = new Set<string>(p.bad ?? []);
  const pickR = (r: string) => { if (!sel) return; const n = { ...pend }; for (const k of Object.keys(n)) if (n[k] === r) delete n[k]; n[sel] = r; setPend(n); setSel(null); };
  return (
    <div>
      <p className="mu">Tap an item on the left, then its partner on the right.</p>
      <div className="mbcols">
        <div>{left.map(x => dl.has(x.id) ? <div key={x.id} className="mbcard ok">{x.t} ↔ {textOf(right, done.find(d => d.l === x.id)!.r)}</div> :
          <button key={x.id} className={'mbcard' + (sel === x.id ? ' sel' : '') + (bad.has(x.id) ? ' bad' : '')} disabled={!live} onClick={() => setSel(x.id)}>{x.t}{pend[x.id] && <span className="mu"> → {textOf(right, pend[x.id])}</span>}</button>)}</div>
        <div>{right.filter(x => !dr.has(x.id)).map(x => <button key={x.id} className={'mbcard' + (linkedR.has(x.id) ? ' linked' : '')} disabled={!live || !sel} onClick={() => pickR(x.id)}>{x.t}</button>)}</div>
      </div>
      {live && <button className="pri" disabled={busy || Object.keys(pend).length === 0} onClick={() => { onCheck(pend); setPend({}); }}>Check ✓</button>}
    </div>);
}

function DominoBoard({ c, p, live, busy, onPlace }: { c: any; p: any; live: boolean; busy: boolean; onPlace: (t: string) => void }) {
  const tiles: Item[] = c.tiles; const chain: string[] = p.chain ?? []; const by = (id: string) => tiles.find(x => x.id === id);
  const rest = tiles.filter(x => !chain.includes(x.id));
  return (
    <div><p className="mu">Build the chain. Tap the tile that comes next.</p>
      <div className="mbchain">{chain.map((id, i) => <div key={id} className="mbtile ok"><span>{by(id)?.a}</span><i>|</i><span>{by(id)?.b}</span>{i < chain.length - 1 && <em>↓</em>}</div>)}</div>
      <h3>Tiles left</h3>
      <div className="mbgrid">{rest.map(x => <button key={x.id} className="mbtile" disabled={!live || busy} onClick={() => onPlace(x.id)}><span>{x.a}</span><i>|</i><span>{x.b}</span></button>)}</div>
    </div>);
}

function SentenceBoard({ c, p, live, busy, onCheck, onNext }: { c: any; p: any; live: boolean; busy: boolean; onCheck: (i: string, s: number[]) => void; onNext: () => void }) {
  const order: string[] = p.order, cur = order[p.cur ?? 0]; const it: Item | undefined = (c.items as Item[]).find(x => x.id === cur); const ss = p.s?.[cur] ?? { att: 0 };
  const [slots, setSlots] = useState<number[]>([]); useEffect(() => { setSlots([]); }, [cur, ss.att]);
  if (!it?.ch) return null;
  const closed = !!ss.done || !!ss.locked; const bad = new Set<number>(ss.bad ?? []); const last = (p.cur ?? 0) >= order.length - 1;
  return (
    <div><p className="mu">Sentence {(p.cur ?? 0) + 1} of {order.length}{c.tries > 0 ? ` · tries left ${Math.max(0, c.tries - (ss.att ?? 0))}` : ''}</p>
      <div className="mbslots">{it.ch.map((_, j) => slots[j] === undefined ? <span key={j} className="mbslot">&nbsp;</span> :
        <button key={j} className={'mbchunk' + (bad.has(j) ? ' bad' : '') + (ss.done ? ' ok' : '')} disabled={!live || closed} onClick={() => setSlots(slots.filter((_, k) => k !== j))}>{it.ch![slots[j]]}</button>)}</div>
      <div className="mbgrid">{it.ch.map((w, i) => slots.includes(i) ? null : <button key={i} className="mbchunk" disabled={!live || closed} onClick={() => setSlots([...slots, i])}>{w}</button>)}</div>
      {ss.locked && ss.shown && <div className="note">Answer: <b>{ss.shown}</b></div>}
      <div className="row">{!closed && live && <button className="pri" disabled={busy || slots.length !== it.ch.length} onClick={() => onCheck(cur, slots)}>Check ✓</button>}
        {closed && !last && <button className="pri" disabled={busy} onClick={onNext}>Next sentence →</button>}</div>
    </div>);
}

function SortBoard({ c, p, live, busy, onSort }: { c: any; p: any; live: boolean; busy: boolean; onSort: (i: string, k: string) => void }) {
  const [sel, setSel] = useState<string | null>(null); const placed: Record<string, string[]> = p.placed ?? {}; const all = new Set(Object.values(placed).flat());
  const items: Item[] = c.items, cats: { id: string; name: string }[] = c.cats; const hint = p.hint as { item: string; cat: string } | null;
  const t = (id: string) => items.find(x => x.id === id)?.t;
  return (
    <div><p className="mu">Tap an item, then tap its category.</p>
      <div className="mbgrid">{items.filter(x => !all.has(x.id)).map(x => <button key={x.id} className={'mbchunk' + (sel === x.id ? ' sel' : '')} disabled={!live} onClick={() => setSel(x.id)}>{x.t}</button>)}</div>
      <div className="mbcats">{cats.map(k => (
        <button key={k.id} className={'mbcat' + (hint && sel === hint.item && hint.cat === k.id ? ' hint' : '')} disabled={!live || !sel || busy} onClick={() => { if (sel) { onSort(sel, k.id); setSel(null); } }}>
          <b>{k.name}</b><span className="mu">{(placed[k.id] ?? []).map(t).join(', ')}</span></button>))}</div>
      {hint && <p className="mu">Hint: the highlighted category is the right one for “{t(hint.item)}”. Tap the item again to see it.</p>}
    </div>);
}

function MemoryBoard({ p, live, busy, onFlip }: { p: any; live: boolean; busy: boolean; onFlip: (i: number) => void }) {
  const up: { i: number; t: string }[] = p.up ?? []; const matched: { a: string; b: string; ix?: number[] }[] = p.matched ?? [];
  const found = new Map<number, string>(); matched.forEach(m => (m.ix ?? []).forEach((i, k) => found.set(i, k === 0 ? m.a : m.b)));
  return (
    <div><p className="mu">Pairs found: {matched.length} of {p.total}</p>
      <div className="mbmem">{Array.from({ length: p.ncards }, (_, i) => { const u = up.find(x => x.i === i); const m = found.get(i); return (
        <button key={i} className={'mbflip' + (m ? ' ok' : u ? ' up' : '')} disabled={!live || busy || !!m || !!u} onClick={() => onFlip(i)}>{m ?? u?.t ?? '?'}</button>); })}</div>
    </div>);
}

export function MatchBuildLive({ sid, c, f, mode, joined, status, run }: { sid: string; c: MbContent; f: MbFormat; mode: string; joined: Participant[]; status: string; run: (fn: () => Promise<void>) => Promise<void> }) {
  const [groups, setGroups] = useState<GroupRow[]>([]); const [rows, setRows] = useState<Awaited<ReturnType<typeof api.listMb>>>([]); const [size, setSize] = useState(3);
  const load = useCallback(async () => { try { const [r, g] = await Promise.all([api.listMb(sid), mode === 'group' ? api.listGroups(sid) : Promise.resolve([] as GroupRow[])]); setRows(r); setGroups(g); } catch { /* keep last */ } }, [sid, mode]);
  useEffect(() => { void load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const name = (id: string) => joined.find(p => p.id === id)?.display_name ?? 'left';
  const state = (r?: typeof rows[number]) => !r ? 'Not started' : r.done ? 'Finished' : r.out ? 'Out of tries or time' : 'Playing';
  const label = MB_FORMATS.find(x => x.id === f)?.name;
  const unteamed = joined.filter(p => !groups.some(g => g.members.some(m => m.participant === p.id)));
  return (
    <section className="card" data-cc="mb-live">
      <div className="row"><h2 className="grow">Match &amp; Build: {label}{mode === 'group' ? ' (teams)' : ''}</h2>
        {mode === 'group' && status !== 'ended' && <><label>Team size <input type="number" min={2} max={8} value={size} style={{ width: 60 }} onChange={e => setSize(Math.max(2, Math.min(8, +e.target.value || 3)))} /></label>
          <button className="pri" disabled={joined.length < 2} onClick={() => run(async () => { await api.setGroups(sid, makeTeams(joined.map(p => p.id), size, a => shuffled(a))); await load(); })}>{groups.length ? 'Re-make teams' : 'Make teams'}</button></>}</div>
      <table><thead><tr><th>{mode === 'group' ? 'Team' : 'Learner'}</th><th>Status</th><th>Points</th><th>Mistakes</th><th>Checks</th></tr></thead><tbody>
        {mode === 'group' ? groups.map(g => { const r = rows.find(x => x.owner_id === g.id); return <tr key={g.id}><td>{g.label}: {g.members.map(m => name(m.participant)).join(', ')}</td><td>{state(r)}</td><td>{r?.points ?? 0}</td><td>{r?.wrong ?? 0}</td><td>{r?.checks ?? 0}</td></tr>; })
          : joined.map(p => { const r = rows.find(x => x.owner_id === p.id); return <tr key={p.id}><td>{p.display_name}</td><td>{state(r)}</td><td>{r?.points ?? 0}</td><td>{r?.wrong ?? 0}</td><td>{r?.checks ?? 0}</td></tr>; })}</tbody></table>
      {mode === 'group' && unteamed.length > 0 && groups.length > 0 && <p className="mu">Not in a team: {unteamed.map(p => p.display_name).join(', ')}</p>}
      <p className="mu">Learners never receive the answers; the database checks every move.{c.time > 0 ? ` Time limit ${c.time} min from the start.` : ''}</p>
    </section>);
}

import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import symbol from '../../assets/brand/vocco-symbol.png';

/** Colour and initials for learners without an avatar image, same rule as the prototype. */
const COLORS = ['#813FFF', '#813FFF', '#38C98B', '#E08A00', '#4E9BFF', '#C2338A'];
export const colorOf = (s: string) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const initials = (n: string) => n.trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
export function Av({ name, size }: { name: string; size?: number }) {
  return <span className="av" style={{ background: colorOf(name), ...(size ? { width: size, height: size, fontSize: Math.round(size * 0.39) } : {}) }}>{initials(name)}</span>;
}

/** The approved phone layout: dark screen, logo and title on top, progress bar, scrolling body, big action button at the bottom. */
export function PhoneShell({ title, sub, right, prog, foot, err, children }: { title: string; sub?: string; right?: ReactNode; prog?: number | null; foot?: ReactNode; err?: string | null; children: ReactNode }) {
  useEffect(() => { document.body.classList.add('phone-mode'); return () => document.body.classList.remove('phone-mode'); }, []);
  return (
    <div className="ph live" data-cc="phone">
      <div className="top"><div className="tl"><img src={symbol} width={30} height={30} alt="VOCCO Lab" style={{ objectFit: 'contain' }} /><div><b>{title}</b>{sub && <small>{sub}</small>}</div></div><div className="tr">{right}</div></div>
      {prog != null ? <div className="pbar"><i style={{ width: Math.round(prog) + '%' }} /></div> : <div style={{ height: 5 }} />}
      <div className="pscroll">{err && <div className="err" role="alert">{err}</div>}{children}</div>
      {foot && <div className="pfoot">{foot}</div>}
    </div>
  );
}
export const Hint = ({ children }: { children: ReactNode }) => <div className="hint">{children}</div>;

/** Lets a format screen set the phone's subtitle, progress bar and bottom button without owning the shell. */
export interface Chrome { sub?: string; prog?: number | null; label?: string; disabled?: boolean; hint?: string; note?: string; onClick?: () => void }
export const ChromeCtx = createContext<(c: Chrome | null) => void>(() => undefined);
export function usePhoneChrome(c: Chrome | null) {
  const set = useContext(ChromeCtx); const ref = useRef(c); ref.current = c;
  const key = c ? [c.sub, c.prog, c.label, c.disabled, c.hint, c.note].join('|') : '';
  useEffect(() => { const cur = ref.current; set(cur ? { ...cur, onClick: () => ref.current?.onClick?.() } : null); }, [key, set]);
  useEffect(() => () => set(null), [set]);
}

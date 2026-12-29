import { useEffect, useState } from 'react';
// The deadline is a server timestamp; `offsetMs` (server time − local time at fetch) keeps phones with wrong clocks honest.
export function Countdown({ deadline, offsetMs = 0 }: { deadline: string | null; offsetMs?: number }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 250); return () => clearInterval(t); }, []);
  if (!deadline) return null;
  const left = Math.max(0, new Date(deadline).getTime() - (Date.now() + offsetMs));
  const s = Math.ceil(left / 1000);
  return <span className={'pill t ' + (s <= 5 ? 'hot' : '')} aria-live="off">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>;
}

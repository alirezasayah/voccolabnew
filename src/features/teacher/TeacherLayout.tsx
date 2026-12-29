import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import symbol from '../../assets/brand/vocco-symbol.png';
import { useAuth } from '../../lib/auth';

export const LAST_SESSION_KEY = 'cc_last_session';
export const rememberSession = (id: string) => { try { localStorage.setItem(LAST_SESSION_KEY, id); } catch { /* private window */ } };
const lastSession = () => { try { return localStorage.getItem(LAST_SESSION_KEY); } catch { return null; } };

/** The approved teacher frame: navy top bar with the four tabs, then the page. */
export function TeacherLayout({ children }: { children: ReactNode }) {
  const { signOut } = useAuth(); const { pathname } = useLocation(); const last = lastSession();
  const tabs: { to: string; label: string; on: boolean }[] = [
    { to: '/teacher', label: 'Challenge Library', on: pathname === '/teacher' || /^\/teacher\/(activity|mb|roleplay|infogap|fsw|questionnaire|interview|board)\b/.test(pathname) },
    { to: '/teacher/lessons', label: 'Lab Control', on: pathname.startsWith('/teacher/lessons') },
    { to: last ? '/teacher/session/' + last : '/teacher/results', label: 'Live Arena', on: pathname.startsWith('/teacher/session') },
    { to: '/teacher/results', label: 'Results', on: pathname === '/teacher/results' },
  ];
  return (
    <>
      <header className="tb"><div className="tbi">
        <div className="brand" data-cc="brand"><img src={symbol} width={30} height={30} alt="" /><span>VOCCO Lab</span></div>
        <nav className="tabs" aria-label="Teacher">{tabs.map(t => <Link key={t.label} to={t.to}><button className={t.on ? 'on' : ''} aria-current={t.on ? 'page' : undefined}>{t.label}{t.label === 'Live Arena' && pathname.startsWith('/teacher/session') ? <span style={{ color: '#FFC857' }}> ●</span> : null}</button></Link>)}</nav>
        <span style={{ color: '#B8B0D0', fontSize: 13 }}>Teacher</span><button className="sm ghost" style={{ color: '#B99AFF' }} onClick={signOut}>Sign out</button>
      </div></header>
      <div className="stage"><div className="tmain">{children}</div></div>
    </>
  );
}

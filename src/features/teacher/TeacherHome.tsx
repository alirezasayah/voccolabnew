import { Brand } from '../../app/Brand';
import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { Activity, ClassRow } from '../../lib/types';
import { importLibrary } from '../../engine/importPrototype';
import { MB_FORMATS } from '../matchbuild/model';

export function TeacherHome() {
  const { signOut } = useAuth();
  const nav = useNavigate();
  const [acts, setActs] = useState<Activity[] | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [className, setClassName] = useState(''); const [meet, setMeet] = useState('');
  const [launching, setLaunching] = useState<string | null>(null);
  const [classId, setClassId] = useState<string>('');
  const load = () => Promise.all([api.listActivities(), api.listClasses()]).then(([a, c]) => { setActs(a); setClasses(c); }).catch(e => setErr(e.message));
  useEffect(() => { void load(); }, []);

  async function launch(a: Activity) {
    setLaunching(a.id); setErr(null);
    try {
      const cls = classes.find(c => c.id === classId);
      const s = await api.createSession(a.id, cls?.id ?? null, cls?.meeting_provider ?? '', cls?.meeting_url ?? '', !!cls?.meeting_url, 12);
      nav('/teacher/session/' + s.id);
    } catch (e) { setErr(friendly((e as Error).message)); } finally { setLaunching(null); }
  }
  async function onImport(ev: ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]; if (!f) return; setErr(null); setMsg(null);
    try {
      const { rows, errors } = importLibrary(JSON.parse(await f.text()));
      if (errors.length) setErr(errors.join('\n'));
      let ok = 0; const problems: string[] = [];
      for (const r of rows) {
        const res = await api.saveActivity(null, r.family, r.format, r.content, r.ready);
        if (res.saved) ok++; else problems.push(`${String(r.content.title)}: ${res.issues.join('; ')}`);
      }
      setMsg(`Imported ${ok} of ${rows.length} activities.` + (problems.length ? ' Not imported as Ready: ' + problems.join(' | ') : ''));
      await load();
    } catch (e) { setErr('Could not read that file: ' + (e as Error).message); }
    ev.target.value = '';
  }
  return (
    <main className="wrap">
      <header className="row"><h1 className="grow"><Brand /></h1><button onClick={signOut}>Sign out</button></header>
      {err && <div className="err" role="alert" style={{ whiteSpace: 'pre-line' }}>{err}</div>}{msg && <div className="note">{msg}</div>}
      <section className="card">
        <h2>Classes</h2>
        {classes.length === 0 && <p className="mu">No classes yet. A class stores the meeting link (Google Meet, BigBlueButton…) that is shown to learners. VOCCO Lab never joins the meeting for them.</p>}
        <ul>{classes.map(c => <li key={c.id}><b>{c.name}</b> {c.meeting_url && <span className="mu">· meeting link saved</span>}</li>)}</ul>
        <form className="row" onSubmit={async e => { e.preventDefault(); try { await api.createClass(className, meet, meet ? 'External meeting' : ''); setClassName(''); setMeet(''); await load(); } catch (x) { setErr((x as Error).message); } }}>
          <input placeholder="Class name" value={className} onChange={e => setClassName(e.target.value)} required maxLength={120} />
          <input placeholder="Meeting link (https://…) optional" value={meet} onChange={e => setMeet(e.target.value)} type="url" />
          <button className="pri">Add class</button>
        </form>
      </section>
      <section className="card">
        <div className="row"><h2 className="grow">Activities</h2>
          <Link to="/teacher/activity/new"><button className="pri">New Answer &amp; Check quiz</button></Link>
          <Link to="/teacher/interview/new"><button className="pri">New pair interview</button></Link>
          <Link to="/teacher/lessons"><button>Lesson planner</button></Link>
          <Link to="/teacher/results"><button>Results</button></Link>
          <select aria-label="New Match & Build activity" value="" onChange={e => { if (e.target.value) nav('/teacher/mb/' + e.target.value + '/new'); }}><option value="">New Match &amp; Build…</option>{MB_FORMATS.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <Link to="/teacher/roleplay/new"><button className="pri">New role-play</button></Link>
          <Link to="/teacher/infogap/new"><button className="pri">New information gap</button></Link>
          <Link to="/teacher/fsw/new"><button className="pri">New Find Someone Who</button></Link>
          <Link to="/teacher/questionnaire/new"><button className="pri">New questionnaire</button></Link>
          <Link to="/teacher/board/new"><button className="pri">New collaborative board</button></Link>
          <label className="btn">Import prototype library (JSON)<input type="file" accept="application/json" onChange={onImport} hidden /></label></div>
        {acts === null ? <p>Loading…</p> : acts.length === 0 ? <p className="mu">Nothing here yet. Create a quiz or import your prototype library.</p> :
          <>
            <label>Run with class <select value={classId} onChange={e => setClassId(e.target.value)}><option value="">No class (guest session)</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <ul className="list">{acts.map(a => (
              <li key={a.id} className="row">
                <span className="grow"><b>{a.title || 'Untitled'}</b> <span className="mu">{a.family.replace('_', ' & ')} · {a.format} · v{a.current_version}</span> <span className={'badge ' + (a.status === 'ready' ? 'r' : '')}>{a.status}</span></span>
                {a.family === 'answer_check' && <Link to={'/teacher/activity/' + a.id}><button>Edit</button></Link>}
                {a.family === 'match_build' && <Link to={'/teacher/mb/' + a.format + '/' + a.id}><button>Edit</button></Link>}
                {a.format === 'board' && <Link to={'/teacher/board/' + a.id}><button>Edit</button></Link>}
                {a.format === 'roleplay' && <Link to={'/teacher/roleplay/' + a.id}><button>Edit</button></Link>}
                {a.format === 'infogap' && <Link to={'/teacher/infogap/' + a.id}><button>Edit</button></Link>}
                {a.format === 'fsw' && <Link to={'/teacher/fsw/' + a.id}><button>Edit</button></Link>}
                {a.format === 'questionnaire' && <Link to={'/teacher/questionnaire/' + a.id}><button>Edit</button></Link>}
                {a.format === 'interview' && <Link to={'/teacher/interview/' + a.id}><button>Edit</button></Link>}
                <button onClick={() => { setErr(null); api.duplicateActivity(a).then(() => { setMsg('Copied as a draft.'); return load(); }).catch(e => setErr((e as Error).message)); }}>Duplicate</button>
                <button className="ghost" onClick={() => { setErr(null); api.archiveActivity(a.id).then(() => { setMsg('Archived: it no longer shows in this list.'); return load(); }).catch(e => setErr((e as Error).message)); }}>Archive</button>
                <button className="nv" disabled={a.status !== 'ready' || launching === a.id} onClick={() => launch(a)}>{launching === a.id ? 'Starting…' : 'Launch'}</button>
              </li>))}</ul>
          </>}
      </section>
    </main>
  );
}
function friendly(m: string) {
  if (m.includes('format_not_available_yet')) return 'This activity format cannot be run live yet. Available now: Answer & Check quizzes, pair interviews, role-plays, information gaps, Find Someone Who, questionnaires, collaborative boards and Match & Build.';
  if (m.includes('activity_not_ready')) return 'Mark the activity Ready (fix the listed problems) before launching.';
  return m;
}

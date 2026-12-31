import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { Activity, ClassRow } from '../../lib/types';
import { importLibrary } from '../../engine/importPrototype';
import { rememberSession } from './TeacherLayout';
import { MB_FORMATS } from '../matchbuild/model';

const EX_FORMATS = [
  { to: '/teacher/interview/new', name: 'Interview', blurb: 'Ask and answer a set of questions with a partner.' },
  { to: '/teacher/questionnaire/new', name: 'Questionnaire', blurb: 'Ask the same questions to several classmates and record answers.' },
  { to: '/teacher/infogap/new', name: 'Information Gap', blurb: 'Each partner holds half the information. Talk to complete the task.' },
  { to: '/teacher/roleplay/new', name: 'Role-play', blurb: 'Act out a scenario with a private role card.' },
  { to: '/teacher/fsw/new', name: 'Find Someone Who', blurb: 'Find classmates who match each statement.' },
  { to: '/teacher/board/new', name: 'Collaborative Board', blurb: 'Build a shared mind map, word cloud, list or categorized board with the whole class.' },
];
const SOON: [string, string][] = [['Opinion Exchange', 'Compare positions and give reasons.'], ['Open Discussion', 'Explore a topic with prompts.'], ['Debate', 'Defend a side and respond.'], ['Advice Challenge', 'Suggest and choose the best advice.'], ['Prediction Challenge', 'Predict an outcome, then compare.'], ['Collaborative Decision', 'Negotiate to a group decision.']];
export function TeacherHome() {
  const { signOut } = useAuth();
  const nav = useNavigate();
  const [acts, setActs] = useState<Activity[] | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [className, setClassName] = useState(''); const [meet, setMeet] = useState('');
  const [launching, setLaunching] = useState<string | null>(null);
  const [classId, setClassId] = useState<string>(''); const [pick, setPick] = useState<null | 'ac' | 'ex' | 'mb'>(null);
  const load = () => Promise.all([api.listActivities(), api.listClasses()]).then(([a, c]) => { setActs(a); setClasses(c); }).catch(e => setErr(e.message));
  useEffect(() => { void load(); }, []);

  async function launch(a: Activity, simulate = false) {
    setLaunching(a.id); setErr(null);
    try {
      const cls = classes.find(c => c.id === classId);
      const s = await api.createSession(a.id, cls?.id ?? null, cls?.meeting_provider ?? '', cls?.meeting_url ?? '', !!cls?.meeting_url, 12);
      if (simulate) await api.setSimulation(s.id, true);
      rememberSession(s.id); nav('/teacher/session/' + s.id);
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
      <div className="hd"><h1>Challenge Library</h1></div>
      {err && <div className="err" role="alert" style={{ whiteSpace: 'pre-line' }}>{err}</div>}{msg && <div className="note">{msg}</div>}
      <div className="fams" data-cc="families">
        <button className="fam ac" onClick={() => setPick(pick === 'ac' ? null : 'ac')}><b>Answer &amp; Check</b><span>Quizzes and structured responses. Speed, First 3, Timed and Free modes.</span><span style={{ marginTop: 'auto', fontWeight: 700 }}>Create a quiz →</span></button>
        <button className="fam ex" onClick={() => setPick(pick === 'ex' ? null : 'ex')}><b>Exchange &amp; Interview</b><span>Speaking, interaction and collaborative tasks for pairs and groups.</span><span style={{ marginTop: 'auto', fontWeight: 700 }}>Create a task →</span></button>
        <button className="fam mb" onClick={() => setPick(pick === 'mb' ? null : 'mb')}><b>Match &amp; Build</b><span>Matching, dominoes, sentence building, sorting and memory games.</span><span style={{ marginTop: 'auto', fontWeight: 700 }}>Create a game →</span></button>
      </div>
      {pick && <section className="card" data-cc="picker"><div className="hd"><h2>{pick === 'ac' ? 'Answer & Check' : pick === 'mb' ? 'Match & Build' : 'Exchange & Interview'}</h2><button className="sm" onClick={() => setPick(null)}>Close</button></div>
        <div className="fmts">
          {pick === 'ac' && <button className="fmt" onClick={() => nav('/teacher/activity/new')}><b>Quiz</b><span>Mix multiple choice, select all, true/false, short answer and sentence completion.</span></button>}
          {pick === 'mb' && MB_FORMATS.map(f => <button key={f.id} className="fmt" onClick={() => nav('/teacher/mb/' + f.id + '/new')}><b>{f.name}</b><span>{f.blurb}</span></button>)}
          {pick === 'ex' && EX_FORMATS.map(f => <button key={f.to} className="fmt" onClick={() => nav(f.to)}><b>{f.name}</b><span>{f.blurb}</span></button>)}
          {pick === 'ex' && <><div style={{ gridColumn: '1/-1', marginTop: 10 }}><b>Discuss &amp; Decide formats</b> <span className="mu">(part of Exchange &amp; Interview)</span></div>{SOON.map(([l, d]) => <button key={l} className="fmt" disabled><b>{l}</b><span>{d}</span><span className="soon">Coming soon</span></button>)}</>}
        </div></section>}
      <section className="card">
        <h2>Your activities</h2>
        <label className="btn" style={{ display: 'inline-flex', marginBottom: 8 }}>Import prototype library (JSON)<input type="file" accept="application/json" onChange={onImport} hidden /></label>
        {acts === null ? <p>Loading…</p> : acts.length === 0 ? <p className="mu">Nothing here yet. Create a quiz or import your prototype library.</p> :
          <>
            <label>Run with class <select value={classId} onChange={e => setClassId(e.target.value)}><option value="">No class (guest session)</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <div className="list">{acts.map(a => (
              <div key={a.id} className="it">
                <span className="ti"><b>{a.title || 'Untitled'}</b><div className="mu">{FAM_NAME[a.family] ?? a.family} · {FMT_NAME[a.format] ?? a.format} · version {a.current_version}</div></span>
                <span className={'badge ' + (a.status === 'ready' ? 'r' : '')}>{a.status === 'ready' ? 'READY' : 'DRAFT'}</span>
                {a.family === 'answer_check' && <button className="sm" title="Rehearse with a simulated class. Nothing is saved to real results." disabled={a.status !== 'ready' || launching === a.id} onClick={() => launch(a, true)}>Simulate class</button>}
                <button className="sm nv" title={a.status !== 'ready' ? 'Mark Ready first' : undefined} disabled={a.status !== 'ready' || launching === a.id} onClick={() => launch(a)}>{launching === a.id ? 'Starting…' : 'Launch'}</button>
                {a.family === 'answer_check' && <Link to={'/teacher/activity/' + a.id}><button className="sm">Edit</button></Link>}
                {a.family === 'match_build' && <Link to={'/teacher/mb/' + a.format + '/' + a.id}><button className="sm">Edit</button></Link>}
                {a.format === 'board' && <Link to={'/teacher/board/' + a.id}><button className="sm">Edit</button></Link>}
                {a.format === 'roleplay' && <Link to={'/teacher/roleplay/' + a.id}><button className="sm">Edit</button></Link>}
                {a.format === 'infogap' && <Link to={'/teacher/infogap/' + a.id}><button className="sm">Edit</button></Link>}
                {a.format === 'fsw' && <Link to={'/teacher/fsw/' + a.id}><button className="sm">Edit</button></Link>}
                {a.format === 'questionnaire' && <Link to={'/teacher/questionnaire/' + a.id}><button className="sm">Edit</button></Link>}
                {a.format === 'interview' && <Link to={'/teacher/interview/' + a.id}><button className="sm">Edit</button></Link>}
                <button className="sm" onClick={() => { setErr(null); api.duplicateActivity(a).then(() => { setMsg('Copied as a draft.'); return load(); }).catch(e => setErr((e as Error).message)); }}>Duplicate</button>
                <button className="sm ghost" onClick={() => { setErr(null); api.archiveActivity(a.id).then(() => { setMsg('Archived: it no longer shows in this list.'); return load(); }).catch(e => setErr((e as Error).message)); }}>Archive</button>
              </div>))}</div>
          </>}
      </section>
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
    </main>
  );
}
const FAM_NAME: Record<string, string> = { answer_check: 'Answer & Check', exchange_interview: 'Exchange & Interview', match_build: 'Match & Build' };
const FMT_NAME: Record<string, string> = { quiz: 'Quiz', interview: 'Interview', roleplay: 'Role-play', infogap: 'Information Gap', fsw: 'Find Someone Who', questionnaire: 'Questionnaire', board: 'Collaborative Board' };
function friendly(m: string) {
  if (m.includes('format_not_available_yet')) return 'This activity format cannot be run live yet. Available now: Answer & Check quizzes, pair interviews, role-plays, information gaps, Find Someone Who, questionnaires, collaborative boards and Match & Build.';
  if (m.includes('activity_not_ready')) return 'Mark the activity Ready (fix the listed problems) before launching.';
  return m;
}

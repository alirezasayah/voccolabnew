import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { ClassRow, LessonFull, LessonRun as Run } from '../../lib/types';
import { clock } from '../matchbuild/model';
import { editorPath, STATE_LABEL, stageToActivity } from './paths';

type St = 'pending' | 'running' | 'done' | 'skipped';
const mapKey = (run: string) => 'cc_run_acts_' + run;
const readMap = (run: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(mapKey(run)) ?? '{}'); } catch { return {}; } };

export function LessonRun() {
  const { id } = useParams(); const nav = useNavigate();
  const [lesson, setLesson] = useState<LessonFull | null>(null); const [run, setRun] = useState<Run | null>(null); const [classes, setClasses] = useState<ClassRow[]>([]); const [cls, setCls] = useState('');
  const [acts, setActs] = useState<Record<string, string>>({}); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [started, setStarted] = useState<Record<string, number>>({}); const [, tick] = useState(0);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [l, runs, cs] = await Promise.all([api.getLesson(id), api.listLessonRuns(id), api.listClasses()]); setLesson(l); setClasses(cs);
      const r = runs.find(x => x.status === 'running') ?? null; setRun(r); if (r) setActs(readMap(r.id));
    } catch (e) { setErr((e as Error).message); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);
  const guard = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(String((e as Error).message)); } finally { setBusy(false); } };
  const stages = useMemo(() => lesson?.structure.stages ?? [], [lesson]);
  if (err && !lesson) return <main className="wrap"><div className="err">{err}</div><Link to="/teacher/lessons">Back</Link></main>;
  if (!lesson) return <main className="wrap">Loading…</main>;
  if (lesson.status !== 'approved') return <main className="wrap"><p>This lesson is not approved yet.</p><Link to={`/teacher/lessons/${lesson.id}`}>Open the lesson</Link></main>;
  const stateOf = (sid: string): St => run?.stage_progress[sid] ?? 'pending';
  const setState = (sid: string, s: St) => guard(async () => { await api.recordLessonStage(run!.id, sid, s); if (s === 'running') setStarted(x => ({ ...x, [sid]: Date.now() })); await load(); });
  const saveActs = (m: Record<string, string>) => { setActs(m); try { localStorage.setItem(mapKey(run!.id), JSON.stringify(m)); } catch { /* optional */ } };
  const createActivity = (sid: string) => guard(async () => {
    const st = stages.find(s => s.id === sid)!; const a = stageToActivity(st); if (!a) return;
    const r = await api.saveActivity(null, a.family, a.format, a.doc, false);
    if (!r.saved || !r.activity_id) throw new Error(r.issues.join('; ') || 'Could not create the activity');
    saveActs({ ...acts, [sid]: r.activity_id }); nav(editorPath(a.family, a.format, r.activity_id));
  });
  const launch = (sid: string) => guard(async () => {
    const c = classes.find(x => x.id === cls);
    const s = await api.createSession(acts[sid], c?.id ?? null, c?.meeting_provider ?? '', c?.meeting_url ?? '', !!c?.meeting_url, 12);
    await api.recordLessonStage(run!.id, sid, 'running'); try { localStorage.setItem('cc_active_run', `${lesson.id}`); } catch { /* optional */ }
    nav(`/teacher/session/${s.id}`);
  });
  const total = stages.reduce((a, s) => a + s.minutes, 0); const doneN = stages.filter(s => ['done', 'skipped'].includes(stateOf(s.id))).length;
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher/lessons">← Lessons</Link><h1 className="grow">{lesson.title}</h1><span className="pill">{total} min planned</span></header>
      {err && <div className="err" role="alert">{err}</div>}
      {!run ? (
        <section className="card"><p>Start a run to track this lesson as you teach it. Progress is saved, so you can leave and come back.</p><button className="pri" disabled={busy} onClick={() => guard(async () => { await api.startLessonRun(lesson.id, null); await load(); })}>Start the lesson</button></section>
      ) : <>
        <section className="card row"><b className="grow">{doneN} of {stages.length} stages finished</b>
          {classes.length > 0 && <label>Class for launched activities <select value={cls} onChange={e => setCls(e.target.value)}><option value="">No class (share the code)</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
          <button disabled={busy} onClick={() => guard(async () => { await api.endLessonRun(run.id, 'completed'); await load(); })}>Finish lesson</button><button disabled={busy} onClick={() => guard(async () => { await api.endLessonRun(run.id, 'abandoned'); await load(); })}>Abandon</button></section>
        {stages.map((s, i) => { const st = stateOf(s.id), t0 = started[s.id], left = t0 ? Math.max(0, s.minutes * 60 - Math.round((Date.now() - t0) / 1000)) : null; const aid = acts[s.id];
          return (
            <section key={s.id} className={'card stage ' + st} data-cc={'stage-' + st}>
              <div className="row"><span className="num">{i + 1}</span><h3 className="grow">{s.title}{s.optional ? ' (optional)' : ''}</h3><span className="pill">{STATE_LABEL[st]}</span><span className="pill">{st === 'running' && left !== null ? '⏱ ' + clock(left) : s.minutes + ' min'}</span></div>
              {s.teacherInstructions && <p><b>You:</b> {s.teacherInstructions}</p>}{s.studentInstructions && <p><b>Learners:</b> {s.studentInstructions}</p>}
              <div className="row wrap">
                {st !== 'running' && st !== 'done' && <button disabled={busy} onClick={() => setState(s.id, 'running')}>Start stage</button>}
                {st === 'running' && <button className="pri" disabled={busy} onClick={() => setState(s.id, 'done')}>Mark done</button>}
                {st !== 'skipped' && st !== 'done' && <button disabled={busy} onClick={() => setState(s.id, 'skipped')}>Skip</button>}
                {st !== 'pending' && <button disabled={busy} onClick={() => setState(s.id, 'pending')}>Reset</button>}
                {s.task && !aid && <button disabled={busy} onClick={() => createActivity(s.id)}>{s.task.contentStatus === 'complete' ? 'Create the activity' : 'Create the activity and add content'}</button>}
                {s.task && aid && <><Link to={editorPath(s.task.family, s.task.format, aid)}><button>Edit activity</button></Link><button className="pri" disabled={busy} onClick={() => launch(s.id)}>Launch to class</button></>}
              </div>
              {s.task && <p className="mu">{s.task.capabilityId.replace('.', ' / ')}{s.task.contentStatus !== 'complete' ? ': the planner could not find all the content in your plan, so the activity opens as a draft for you to complete.' : '.'}</p>}
            </section>); })}
      </>}
    </main>);
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { generateLesson } from '../../planner/pipeline';
import { report } from '../../planner/audit';
import { productionRegistry } from '../../planner/productionRegistry';
import type { AuditReport, Lesson, Stage } from '../../planner/types';
import { AUDIT_LABEL } from './paths';

const SAMPLE = `Teacher writes on the board: "Do you like pizza?"
Elicit the answers from the class.
Students ask and answer 3 questions in pairs about food.
Teacher monitors and gives feedback.
Optional: students write two sentences about their partner.`;

export function LessonEditor() {
  const { id } = useParams(); const nav = useNavigate(); const reg = useMemo(() => productionRegistry(), []);
  const [title, setTitle] = useState(''); const [source, setSource] = useState(''); const [lesson, setLesson] = useState<Lesson | null>(null); const [audit, setAudit] = useState<AuditReport | null>(null);
  const [lid, setLid] = useState<string | null>(id && id !== 'new' ? id : null); const [status, setStatus] = useState<'draft' | 'approved' | 'archived'>('draft'); const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => {
    if (!id || id === 'new') return;
    api.getLesson(id).then(l => { setTitle(l.title); setSource(l.source_text); setLesson(l.structure); setAudit(l.audit); setStatus(l.status); }).catch(e => setErr((e as Error).message));
  }, [id]);
  async function generate() {
    setBusy(true); setErr(null); setOk(null);
    try { const r = await generateLesson(source, { registry: reg, runtime: 'server', title: title.trim() || undefined }); setLesson(r.lesson); setAudit(r.audit); setDirty(true); if (!title.trim()) setTitle(r.lesson.title); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const editStage = (i: number, p: Partial<Stage>) => { setLesson(l => { if (!l) return l; const n = structuredClone(l); Object.assign(n.stages[i], p); return n; }); setDirty(true); };
  function recheck(l: Lesson) { const a = report(l, reg, 'server', [], 0); setAudit(a); return a; }
  async function save(): Promise<string | null> {
    if (!lesson) return null; setBusy(true); setErr(null); setOk(null);
    try { const l = { ...lesson, title: title.trim() || lesson.title, sourceText: source }; const a = recheck(l); const newId = await api.saveLesson(lid, l.title, source, l, a); setLid(newId); setStatus('draft'); setDirty(false); setOk(`Saved as a draft. Check result: ${AUDIT_LABEL[a.overall]}.`); if (!lid) nav(`/teacher/lessons/${newId}`, { replace: true }); return newId; }
    catch (e) { setErr((e as Error).message); return null; } finally { setBusy(false); }
  }
  async function approve() {
    const idNow = dirty || !lid ? await save() : lid; if (!idNow) return; setBusy(true);
    try { await api.setLessonStatus(idNow, 'approved'); setStatus('approved'); setOk('Approved. You can run this lesson now.'); } catch (e) { setErr(String((e as Error).message).includes('cannot_approve') ? 'A lesson that failed or was not checked cannot be approved. Fix the findings first.' : (e as Error).message); } finally { setBusy(false); }
  }
  const crit = audit?.findings.filter(f => f.severity === 'critical') ?? [];
  return (
    <main className="wrap">
      <header className="row"><Link to="/teacher/lessons">← Lessons</Link><h1 className="grow">{lid ? 'Lesson' : 'New lesson'}</h1><span className="pill">{status === 'approved' ? 'Approved' : 'Draft'}</span></header>
      <section className="card">
        <label>Title<input value={title} maxLength={160} onChange={e => { setTitle(e.target.value); setDirty(true); }} /></label>
        <label>Your lesson plan, one step per line<textarea rows={9} value={source} placeholder={SAMPLE} onChange={e => { setSource(e.target.value); setDirty(true); }} /></label>
        <div className="row"><button className="pri" disabled={busy || !source.trim()} onClick={generate}>{lesson ? 'Regenerate from the plan' : 'Build the lesson'}</button>{!source.trim() && <button onClick={() => setSource(SAMPLE)}>Use an example</button>}
          {lesson && <span className="mu">Regenerating replaces your edits to the stages below.</span>}</div>
      </section>
      {err && <div className="err" role="alert">{err}</div>}
      {lesson && audit && <>
        <section className="card" data-cc="lesson-audit"><h2>Check result: {AUDIT_LABEL[audit.overall]}</h2>
          <p className="mu">{audit.sourceCoverage.traced} of {audit.sourceCoverage.total} steps of your plan are covered by a stage. Pedagogy checks are rule-of-thumb, not a teacher's judgement.</p>
          {lesson.gaps.length > 0 && <><h3>Things this app cannot run yet</h3><ul>{lesson.gaps.map((g, i) => <li key={i}><b>{g.severity}</b>: {g.need}. {g.reason}</li>)}</ul></>}
          {audit.findings.length > 0 && <details open={crit.length > 0}><summary>{audit.findings.length} findings{crit.length ? `, ${crit.length} critical` : ''}</summary><ul>{audit.findings.map(f => <li key={f.id}><b>{f.severity}</b> [{f.layer}] {f.message}</li>)}</ul></details>}
          {audit.repairs.length > 0 && <p className="mu">Automatic repairs: {audit.repairs.join('; ')}.</p>}
        </section>
        <section className="card"><h2>Stages ({lesson.stages.length}, {lesson.stages.reduce((a, s) => a + (s.minutes || 0), 0)} min)</h2>
          {lesson.stages.map((s, i) => (
            <div className="card inner" key={s.id}>
              <div className="row"><span className="num">{i + 1}</span><input className="grow" aria-label={'Stage title ' + (i + 1)} value={s.title} maxLength={120} onChange={e => editStage(i, { title: e.target.value })} />
                <label>min <input type="number" min={1} max={120} style={{ width: 70 }} value={s.minutes} onChange={e => editStage(i, { minutes: Math.max(1, Math.min(120, +e.target.value || 1)) })} /></label></div>
              <p className="mu">{s.optional ? 'Optional. ' : ''}{s.task ? `Activity: ${s.task.capabilityId.replace('.', ' / ')} (${s.task.contentStatus === 'complete' ? 'content found in your plan' : 'you will add the content'})` : 'Teacher-led: you do this live.'}</p>
              <label>What you do<textarea rows={2} value={s.teacherInstructions} onChange={e => editStage(i, { teacherInstructions: e.target.value })} /></label>
              <label>What learners see<textarea rows={2} value={s.studentInstructions} onChange={e => editStage(i, { studentInstructions: e.target.value })} /></label>
            </div>))}
        </section>
        <details className="card"><summary>How each step of your plan was handled</summary><table><thead><tr><th>Step</th><th>Decision</th><th>Why</th></tr></thead><tbody>{lesson.traceability.map(t => <tr key={t.stepId}><td>{t.text}</td><td>{t.decision.replace(/_/g, ' ')}</td><td>{t.explanation}</td></tr>)}</tbody></table></details>
        {ok && <div className="note" role="status">{ok}</div>}
        <div className="row sticky"><button disabled={busy} onClick={() => void save()}>Save draft</button><button disabled={busy} onClick={() => lesson && recheck(lesson)}>Check again</button><button className="pri" disabled={busy || audit.overall === 'failed'} onClick={approve}>Approve</button>
          {status === 'approved' && lid && !dirty && <Link to={`/teacher/lessons/${lid}/run`}><button className="pri">Run this lesson</button></Link>}</div>
        <p className="mu">Editing an approved lesson sends it back to draft so approval always refers to what was checked.</p>
      </>}
    </main>);
}

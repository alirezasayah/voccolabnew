// End-to-end run of a simulated class against a REAL PostgreSQL 16 database with the real migrations, RLS and grading functions.
// Each virtual student calls join_session / submit_answer as its own authenticated user (role switched per call, JWT claims set),
// exactly as a real learner would. The engine never grades anything: every point is awarded by the database.
// What this does NOT cover: Supabase Auth itself, the network, or a browser. Needs PGHOST/PGPORT/PGUSER (a local server).
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { gradeAnswer } from '../src/engine/grading';
import { DEFAULTS } from '../src/sim/engine';
import { Simulation, type SimEvent, type SimTransport } from '../src/sim/runner';
import type { Question } from '../src/engine/types';

const DB = 'cc_sim_' + process.pid, ENV = { ...process.env };
const psql = (sql: string, db = DB) => execFileSync('psql', ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-d', db, '-c', sql], { env: ENV, encoding: 'utf8' }).trim();
const psqlFile = (f: string) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', DB, '-f', f], { env: ENV, encoding: 'utf8' });
const as = (uid: string, anon: boolean, call: string) => { const out = psql(`begin; select set_config('request.jwt.claims', '${JSON.stringify({ sub: uid, role: 'authenticated', is_anonymous: anon })}', true); set local role authenticated; select ${call}; commit;`); return JSON.parse(out.split('\n').pop()!); };
let pass = 0, fail = 0; const ok = (n: string, c: boolean, extra = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? '  ' + extra : '')); };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const lit = (v: unknown) => "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";

const questions: Question[] = [
  { id: 'q1', type: 'mc', text: 'Capital of France?', pts: 10, opts: [{ id: 'a', t: 'Paris' }, { id: 'b', t: 'Rome' }, { id: 'c', t: 'Oslo' }], correct: ['a'] },
  { id: 'q2', type: 'tf', text: 'The sun is a star.', pts: 10, tf: true },
  { id: 'q3', type: 'sa', text: 'Opposite of hot?', pts: 10, accepted: ['cold', 'cool'] },
  { id: 'q4', type: 'ms', text: 'Fruits', pts: 10, opts: [{ id: 'a', t: 'apple' }, { id: 'b', t: 'carrot' }, { id: 'c', t: 'pear' }], correct: ['a', 'c'] },
  { id: 'q5', type: 'sc', text: '', pts: 10, blanks: [{ id: 'b1', acc: 'went|gone' }, { id: 'b2', acc: 'to' }] },
];
const doc = { title: 'Sim e2e quiz', instr: 'Answer.', mode: 'solo', set: { mode: 'timed', timer: 3, fb: 'teacher', lb: true, bonus: 0, rew: [30, 20, 10] }, pm: {}, cap: {}, c: { qs: questions } };

function transport(): SimTransport {
  return {
    async createStudent(name) { const id = randomUUID(); psql(`insert into auth.users(id, is_anonymous) values ('${id}', true)`); return { id }; },
    async join(h, code, name) { const j = as(h.id, true, `public.join_session('${code}', '${name.replace(/'/g, "''")}')`); if (!j.ok) throw new Error(j.error); return { participantId: j.participant_id, displayName: j.display_name }; },
    async submit(h, sid, item, answer) { return as(h.id, true, `public.submit_answer('${sid}', '${item}', ${lit(answer)})`); },
  };
}

async function main() {
  psql(`create database ${DB}`, 'postgres');
  try {
    const dir = new URL('../supabase/', import.meta.url).pathname;
    psqlFile(dir + 'tests/00_supabase_stub.sql');
    for (const f of readdirSync(dir + 'migrations').filter(f => /^000[1-5]|^0007|^0008|^0009/.test(f)).sort()) psqlFile(dir + 'migrations/' + f);
    const teacher = randomUUID();
    psql(`insert into auth.users(id, email, is_anonymous) values ('${teacher}','t@example.invalid', false)`);
    const T = (call: string) => as(teacher, false, call);
    const mkSession = (d: unknown = doc) => { const a = T(`public.save_activity(null,'answer_check','quiz',${lit(d)},true)`); return T(`to_jsonb(public.create_session('${a.activity_id}'))`); };

    // ---- Run 1: full class, 10 virtual students, average profile
    const ses = mkSession();
    T(`to_jsonb(public.set_session_simulation('${ses.id}', true)::text)`);
    const ev: SimEvent[] = [];
    const sim = new Simulation({ settings: { ...DEFAULTS, count: 10, preset: 'average', participation: 0.93, seed: 5 }, questions, timerSec: 3 * 40, free: false, code: ses.join_code, sessionId: ses.id,
      transport: transport(), timeScale: 40, joinGapMs: 0, tickMs: 50, pollMs: 150, onEvent: e => ev.push(e),
      host: { async getSession() { return psql(`select row_to_json(s) from (select status, current_index, q_state, q_opened_at from public.sessions where id='${ses.id}') s`).length ? JSON.parse(psql(`select row_to_json(s) from (select status, current_index, q_state, q_opened_at from public.sessions where id='${ses.id}') s`)) : (null as never); },
        async markSimulated(ids) { T(`public.mark_simulated('${ses.id}', array[${ids.map(i => `'${i}'::uuid`).join(',')}])`); } } });
    const running = sim.start();
    await sleep(1500);   // students join (transport is synchronous, so this is quick)
    ok('10 virtual students joined', sim.stats.joined === 10, `joined=${sim.stats.joined}`);
    ok('they appear in the teacher participant list', Number(psql(`select count(*) from public.participants where session_id='${ses.id}' and status='joined'`)) === 10);
    ok('students are labelled as simulated and the session is flagged', Number(psql(`select count(*) from public.participants where session_id='${ses.id}' and is_simulated`)) === 10 && psql(`select is_simulation from public.sessions where id='${ses.id}'`) === 't');
    T(`to_jsonb(public.start_session('${ses.id}')::text)`);
    for (let q = 0; q < questions.length; q++) {
      if (q > 0) T(`to_jsonb(public.go_to_question('${ses.id}', ${q})::text)`);
      await sleep(3600);
      T(`to_jsonb(public.close_question('${ses.id}')::text)`);
    }
    T(`to_jsonb(public.end_session('${ses.id}')::text)`);
    await Promise.race([running, sleep(4000)]); await sim.stop();
    const subs = JSON.parse(psql(`select coalesce(json_agg(row_to_json(s)),'[]') from (select participant_id, item_id, answer, is_correct, points, response_ms from public.submissions where session_id='${ses.id}') s`)) as any[];
    ok('students submitted answers on their own', subs.length > 30, `${subs.length} submissions of max 50`);
    const rate = subs.filter(s => s.is_correct).length / subs.length;
    ok('some answers are correct and some are incorrect', rate > 0.35 && rate < 0.97, `correct ${(100 * rate).toFixed(0)}%`);
    ok('not every student behaves the same (different totals)', new Set(JSON.parse(psql(`select json_agg(t) from (select coalesce(sum(points),0) t from public.score_events where session_id='${ses.id}' group by participant_id) x`))).size > 2);
    const ms = subs.map(s => s.response_ms as number); ok('students answered at different speeds', new Set(ms).size > ms.length * 0.6 && Math.max(...ms) - Math.min(...ms) > 300, `spread ${Math.max(...ms) - Math.min(...ms)} ms`);
    ok('some students skipped questions (participation < 100%)', sim.stats.skipped > 0, `${sim.stats.skipped} skipped`);
    const crossOk = subs.every(s => { const q = questions.find(x => x.id === s.item_id)!; return gradeAnswer(q, s.answer).ok === s.is_correct; });
    ok('database grading agrees with the independent TypeScript grader on every submission', crossOk);
    const lb = T(`public.get_leaderboard('${ses.id}')`);
    const dbPts = Number(psql(`select coalesce(sum(points),0) from public.score_events where session_id='${ses.id}'`));
    ok('leaderboard lists all 10 and the total equals the database score events', lb.rows.length === 10 && lb.rows.reduce((a: number, r: any) => a + r.points, 0) === dbPts, `total ${dbPts} points`);
    ok('final results show differences between students', new Set(lb.rows.map((r: any) => r.points)).size > 2 && lb.rows[0].points > lb.rows[9].points);
    ok('in a teacher-revealed class the students do not see their own result (engine knows 0), the database holds all points', sim.stats.points === 0 && dbPts > 0, `engine ${sim.stats.points} vs db ${dbPts}`);

    // ---- Isolation: a normal session is untouched, and real reports can exclude simulations
    const real = mkSession();
    ok('a normal session is not flagged as a simulation', psql(`select is_simulation from public.sessions where id='${real.id}'`) === 'f');
    ok('real-session query excludes the simulation', psql(`select count(*) from public.sessions where not is_simulation and teacher_id='${teacher}'`) === '1');
    ok('no simulated participant exists outside the simulation session', psql(`select count(*) from public.participants where is_simulated and session_id <> '${ses.id}'`) === '0');

    // ---- Run 2: pause / resume / stop
    const s2 = mkSession({ ...doc, set: { ...doc.set, mode: 'free', timer: 0 } }); T(`to_jsonb(public.set_session_simulation('${s2.id}', true)::text)`);
    const ev2: SimEvent[] = [];
    const sim2 = new Simulation({ onEvent: e => ev2.push(e), settings: { ...DEFAULTS, count: 4, participation: 1, meanSeconds: 25, seed: 9 }, questions, timerSec: 0, free: true, code: s2.join_code, sessionId: s2.id, transport: transport(),
      timeScale: 20, joinGapMs: 0, tickMs: 50, pollMs: 100,
      host: { async getSession() { return JSON.parse(psql(`select row_to_json(s) from (select status, current_index, q_state, q_opened_at from public.sessions where id='${s2.id}') s`)); }, async markSimulated(ids) { T(`public.mark_simulated('${s2.id}', array[${ids.map(i => `'${i}'::uuid`).join(',')}])`); } } });
    const run2 = sim2.start(); await sleep(800);
    T(`to_jsonb(public.start_session('${s2.id}')::text)`);
    await sleep(1200);
    const count = () => Number(psql(`select count(*) from public.submissions where session_id='${s2.id}'`));
    const before = count(); ok('free-pace simulation submits answers once started', before > 0, `${before} so far`);
    sim2.pause(); await sleep(400); const atPause = count(); await sleep(1500);
    ok('pause stops new answers', count() === atPause, `${atPause} -> ${count()}`);
    sim2.resume(); await sleep(2500);
    ok('resume continues', count() > atPause, `${atPause} -> ${count()}`); ok('free pace gives students their own result (engine saw correct answers and points)', sim2.stats.correct > 0 && sim2.stats.points > 0, JSON.stringify(sim2.stats));
    await sim2.stop(); await Promise.race([run2, sleep(1000)]); const atStop = count(); await sleep(1200);
    ok('stop ends the simulation for good', sim2.state === 'stopped' && count() === atStop);
  } finally { try { psql(`drop database if exists ${DB}`, 'postgres'); } catch { /* ignore */ } }
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error('CRASH', e); try { psql(`drop database if exists ${DB}`, 'postgres'); } catch { /* ignore */ } process.exit(2); });

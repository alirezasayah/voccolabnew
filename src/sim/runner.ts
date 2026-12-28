// Runs virtual students against a live session through a transport. The transport uses the SAME functions real learners use
// (anonymous sign-in, join_session, submit_answer); this file never grades or scores anything.
import type { Question } from '../engine/types';
import { craftAnswer, decide, makeStudents, mulberry32, type SimSettings, type Student } from './engine';

export interface StudentHandle { id: string }
export interface SubmitResult { accepted: boolean; reason?: string; correct?: boolean; points?: number }
export interface SimTransport {
  createStudent(name: string): Promise<StudentHandle>;
  join(h: StudentHandle, code: string, name: string): Promise<{ participantId: string; displayName: string }>;
  submit(h: StudentHandle, sessionId: string, itemId: string, answer: unknown): Promise<SubmitResult>;
  dispose?(): Promise<void> | void;
}
export interface HostSession { status: 'lobby' | 'live' | 'ended'; current_index: number; q_state: 'idle' | 'open' | 'closed' | 'revealed'; q_opened_at?: string | null }
export interface SimHost { getSession(): Promise<HostSession>; markSimulated(participantIds: string[]): Promise<void> }
export type SimEvent =
  | { type: 'joined'; student: string } | { type: 'answered'; student: string; q: number; correct?: boolean; points?: number }
  | { type: 'skipped'; student: string; q: number; reason: string } | { type: 'late'; student: string; q: number; reason: string }
  | { type: 'error'; student?: string; message: string } | { type: 'state'; state: SimState };
export type SimState = 'idle' | 'joining' | 'waiting' | 'running' | 'paused' | 'stopped' | 'finished';
export interface SimStats { joined: number; answered: number; correct: number; points: number; skipped: number; late: number; errors: number }
export interface SimConfig { settings: SimSettings; questions: Question[]; timerSec: number; free: boolean; code: string; sessionId: string; transport: SimTransport; host: SimHost;
  timeScale?: number; joinGapMs?: number; tickMs?: number; pollMs?: number; onEvent?: (e: SimEvent) => void }
interface Job { due: number; student: Student; q: number; run: () => Promise<void> }

export class Simulation {
  state = 'idle' as SimState; stats: SimStats = { joined: 0, answered: 0, correct: 0, points: 0, skipped: 0, late: 0, errors: 0 };
  private joined: { st: Student; h: StudentHandle; pid: string }[] = []; private jobs: Job[] = []; private now = 0; private timer: ReturnType<typeof setInterval> | null = null;
  private seen = ''; private lastPoll = -1e9; private busy = false; private rng; private freeNext = new Map<number, number>(); private cfg: Required<Pick<SimConfig, 'timeScale' | 'joinGapMs' | 'tickMs' | 'pollMs'>>;
  private resolveDone: (() => void) | null = null;
  constructor(private c: SimConfig) { this.rng = mulberry32(c.settings.seed * 7919 + 13); this.cfg = { timeScale: c.timeScale ?? 1, joinGapMs: c.joinGapMs ?? 250, tickMs: c.tickMs ?? 100, pollMs: c.pollMs ?? 700 }; }
  private cur(): SimState { return this.state; }
  private emit(e: SimEvent) { this.c.onEvent?.(e); }
  private set(s: SimState) { this.state = s; this.emit({ type: 'state', state: s }); }
  /** Resolves when the simulation stops or the session ends. */
  async start(): Promise<void> {
    if (this.state !== 'idle') return;
    this.set('joining');
    const students = makeStudents(this.c.settings);
    for (const st of students) {
      if (this.cur() !== 'joining') break;
      try {
        const h = await this.c.transport.createStudent(st.name);
        const j = await this.c.transport.join(h, this.c.code, st.name);
        this.joined.push({ st: { ...st, name: j.displayName }, h, pid: j.participantId }); this.stats.joined++; this.emit({ type: 'joined', student: j.displayName });
      } catch (e) { this.stats.errors++; this.emit({ type: 'error', student: st.name, message: (e as Error).message }); }
      if (this.cfg.joinGapMs) await new Promise(r => setTimeout(r, this.cfg.joinGapMs));
    }
    if (this.cur() !== 'joining') return;
    try { await this.c.host.markSimulated(this.joined.map(j => j.pid)); } catch (e) { this.stats.errors++; this.emit({ type: 'error', message: 'Could not label students as simulated: ' + (e as Error).message }); }
    this.set('waiting');
    this.timer = setInterval(() => void this.tick(), this.cfg.tickMs);
    await new Promise<void>(res => { this.resolveDone = res; });
  }
  pause() { if (this.state === 'running' || this.state === 'waiting') this.set('paused'); }
  resume() { if (this.state === 'paused') this.set(this.jobs.length || this.seen ? 'running' : 'waiting'); }
  async stop() { if (this.state === 'stopped' || this.state === 'finished') return; this.set('stopped'); await this.end(); }
  private async end() { if (this.timer) clearInterval(this.timer); this.timer = null; this.jobs = []; await this.c.transport.dispose?.(); this.resolveDone?.(); }
  private async tick() {
    if (this.busy) return; this.busy = true;
    try {
      if (this.state === 'paused') return;
      this.now += this.cfg.tickMs;
      if (this.now - this.lastPoll >= this.cfg.pollMs) { this.lastPoll = this.now; await this.poll(); }
      const due = this.jobs.filter(j => j.due <= this.now); this.jobs = this.jobs.filter(j => j.due > this.now);
      await Promise.all(due.map(j => j.run()));
    } catch (e) { this.stats.errors++; this.emit({ type: 'error', message: (e as Error).message }); } finally { this.busy = false; }
  }
  private async poll() {
    const s = await this.c.host.getSession();
    if (s.status === 'ended') { if (this.state !== 'stopped') { this.set('finished'); await this.end(); } return; }
    if (s.status !== 'live') return;
    if (this.state === 'waiting') this.set('running');
    if (this.c.free) { this.planFree(); return; }
    if (s.q_state !== 'open') return;
    const key = s.current_index + '|' + (s.q_opened_at ?? ''); if (key === this.seen) return;
    this.seen = key; this.planQuestion(s.current_index);
  }
  private plan(j: { st: Student; h: StudentHandle }, q: number, delaySec: number, correct: boolean) {
    const question = this.c.questions[q];
    this.jobs.push({ due: this.now + (delaySec * 1000) / this.cfg.timeScale, student: j.st, q, run: async () => {
      try {
        const r = await this.c.transport.submit(j.h, this.c.sessionId, question.id, craftAnswer(question, correct, this.rng));
        if (r.accepted) { this.stats.answered++; if (r.correct) this.stats.correct++; this.stats.points += r.points ?? 0; this.emit({ type: 'answered', student: j.st.name, q, correct: r.correct, points: r.points }); }
        else if (r.reason === 'already_answered') this.freeNext.set(j.st.index, q + 1);
        else { this.stats.late++; this.emit({ type: 'late', student: j.st.name, q, reason: r.reason ?? 'refused' }); }
        if (this.c.free) this.freeNext.set(j.st.index, q + 1);
      } catch (e) { this.stats.errors++; this.emit({ type: 'error', student: j.st.name, message: (e as Error).message }); if (this.c.free) this.freeNext.set(j.st.index, q + 1); }
      this.freeBusy.delete(j.st.index);
    } });
  }
  private freeBusy = new Set<number>();
  private planQuestion(q: number) {
    for (const j of this.joined) {
      const d = decide(j.st, this.c.settings, this.rng, this.c.timerSec);
      if (d.skip) { this.stats.skipped++; this.emit({ type: 'skipped', student: j.st.name, q, reason: d.reason! }); continue; }
      this.plan(j, q, d.delaySec, d.correct);
    }
  }
  private planFree() {
    for (const j of this.joined) {
      const q = this.freeNext.get(j.st.index) ?? 0;
      if (q >= this.c.questions.length || this.freeBusy.has(j.st.index)) continue;
      this.freeBusy.add(j.st.index);
      const d = decide(j.st, this.c.settings, this.rng, 0);
      if (d.skip) { this.stats.skipped++; this.emit({ type: 'skipped', student: j.st.name, q, reason: d.reason! }); this.freeNext.set(j.st.index, this.c.questions.length); /* free pace is strictly in order: a student who skips stops here */ this.freeBusy.delete(j.st.index); continue; }
      this.plan(j, q, d.delaySec, d.correct);
    }
  }
}

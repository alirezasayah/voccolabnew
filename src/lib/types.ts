import type { Question } from '../engine/types';
export interface Activity { id: string; family: string; format: string; title: string; status: 'draft' | 'ready' | 'archived'; current_version: number; updated_at: string }
export interface ClassRow { id: string; name: string; meeting_provider: string; meeting_url: string; archived_at: string | null }
export interface Session { id: string; title: string; family: string; format: string; mode: string; join_code: string; status: 'lobby' | 'live' | 'ended'; locked: boolean;
  current_index: number; q_state: 'idle' | 'open' | 'closed' | 'revealed'; q_deadline: string | null; revealed: string[]; snapshot: { title: string; instr: string; c: { qs: Question[]; [k: string]: any }; set?: Record<string, unknown> }; settings: Record<string, any>; runtime: Record<string, any>;
  meeting_url: string; meeting_provider: string; meeting_share: boolean; max_participants: number; is_simulation?: boolean; activity_id?: string | null; activity_version?: number | null }
export interface Participant { id: string; session_id: string; display_name: string; status: 'joined' | 'removed'; last_seen: string; is_simulated?: boolean; avatar?: string | null }
export interface MyState { server_time: string; removed?: boolean; session: Omit<Session, 'join_code' | 'meeting_url' | 'meeting_provider' | 'meeting_share'> & { meeting: { provider: string; url: string } | null };
  participant: { id: string; display_name: string }; answered: { item_id: string }[] }
export interface Reveal { item_id: string; key: Record<string, any>; my_answer: unknown; my_correct: boolean | null; my_points: number; answered: boolean }
export interface LeaderRow { participant: string; name: string; points: number; rank: number; avatar?: string | null }
export interface GroupRow { id: string; label: string; kind: 'pair' | 'group'; members: { participant: string; role: string }[] }
export interface BoardItem { id: string; author_id: string | null; parent_id: string | null; category: string | null; body: string; approved: boolean; created_at: string }

export interface LessonRow { id: string; title: string; status: 'draft' | 'approved' | 'archived'; audit_status: string; generator_kind: string; version: number; updated_at: string; created_at: string }
export interface LessonFull extends LessonRow { source_text: string; structure: import('../planner/types').Lesson; audit: import('../planner/types').AuditReport | null; registry_version: string }
export interface LessonRun { id: string; lesson_id: string; session_id: string | null; status: 'running' | 'completed' | 'abandoned'; stage_progress: Record<string, 'pending' | 'running' | 'done' | 'skipped'>; started_at: string; ended_at: string | null }

export interface IvView { round: number; qi: number; phase: 'run' | 'switch' | 'done'; notes: Record<string, string> }

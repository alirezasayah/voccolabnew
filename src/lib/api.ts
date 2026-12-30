// Thin typed wrappers over Supabase RPCs. Every rule (scoring, timing, permissions) lives in the database, not here.
import { supabase } from './supabase';
import type { RpCard } from '../features/roleplay/model';
import type { IgCard } from '../features/infogap/model';
import type { FswRecord } from '../features/fsw/model';
import type { SurveyRow } from '../features/questionnaire/model';
import type { MbView } from '../features/matchbuild/model';
import type { Progression } from '../features/gamify/model';
import type { AuditReport, Lesson } from '../planner/types';
import type { IvView, Activity, BoardItem, LessonFull, LessonRow, LessonRun, ClassRow, GroupRow, LeaderRow, MyState, Participant, Reveal, Session } from './types';

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}
export const api = {
  // teacher
  listActivities: async (): Promise<Activity[]> => { const { data, error } = await supabase.from('activities').select('*').neq('status', 'archived').order('updated_at', { ascending: false }); if (error) throw error; return data as Activity[]; },
  getActivityContent: async (id: string, version: number): Promise<Record<string, any>> => { const { data, error } = await supabase.from('activity_versions').select('content').eq('activity_id', id).eq('version', version).single(); if (error) throw error; return data.content; },
  saveActivity: (id: string | null, family: string, format: string, content: unknown, ready: boolean) => rpc<{ saved: boolean; activity_id?: string; version?: number; issues: string[] }>('save_activity', { p_activity_id: id, p_family: family, p_format: format, p_content: content, p_ready: ready }),
  archiveActivity: async (id: string) => { const { error } = await supabase.from('activities').update({ status: 'archived' }).eq('id', id); if (error) throw error; },
  /** Copy an activity (latest version) into a new draft titled "<title> (copy)". */
  duplicateActivity: async (a: Activity): Promise<string> => {
    const content = await api.getActivityContent(a.id, a.current_version); const copy = { ...content, title: ((content.title as string) || a.title || 'Untitled') + ' (copy)' };
    const r = await api.saveActivity(null, a.family, a.format, copy, false); if (!r.saved || !r.activity_id) throw new Error(r.issues.join('; ') || 'copy_failed'); return r.activity_id;
  },
  listPastSessions: async (): Promise<{ id: string; title: string; family: string; format: string; status: string; is_simulation: boolean; created_at: string; ended_at: string | null }[]> => { const { data, error } = await supabase.from('sessions').select('id,title,family,format,status,is_simulation,created_at,ended_at').neq('status', 'lobby').order('created_at', { ascending: false }).limit(60); if (error) throw error; return data as never; },
  listClasses: async (): Promise<ClassRow[]> => { const { data, error } = await supabase.from('classes').select('*').is('archived_at', null).order('created_at'); if (error) throw error; return data as ClassRow[]; },
  createClass: async (name: string, meetingUrl: string, provider: string) => { const { data: u } = await supabase.auth.getUser(); const { error } = await supabase.from('classes').insert({ teacher_id: u.user!.id, name, meeting_url: meetingUrl, meeting_provider: provider }); if (error) throw error; },
  createSession: (activityId: string, classId: string | null, provider: string, url: string, share: boolean, max: number) => rpc<Session>('create_session', { p_activity_id: activityId, p_class_id: classId, p_meeting_provider: provider, p_meeting_url: url, p_meeting_share: share, p_max: max }),
  getSession: async (id: string): Promise<Session> => { const { data, error } = await supabase.from('sessions').select('*').eq('id', id).single(); if (error) throw error; return data as Session; },
  listParticipants: async (sid: string): Promise<Participant[]> => { const { data, error } = await supabase.from('participants').select('*').eq('session_id', sid).order('joined_at'); if (error) throw error; return data as Participant[]; },
  setSimulation: (sid: string, flag: boolean) => rpc<void>('set_session_simulation', { p_session: sid, p_flag: flag }),
  markSimulated: (sid: string, ids: string[]) => rpc<number>('mark_simulated', { p_session: sid, p_participants: ids }),
  listSurvey: async (sid: string): Promise<SurveyRow[]> => { const { data, error } = await supabase.from('survey_rows').select('id,surveyor_id,respondent_id,respondent_name,answers').eq('session_id', sid).order('created_at'); if (error) throw error; return data as SurveyRow[]; },
  surveySave: (sid: string, respondent: string, answers: Record<string, unknown>) => rpc<string>('survey_save_row', { p_session: sid, p_respondent: respondent, p_answers: answers }),
  surveyResults: (sid: string) => rpc<import('../features/questionnaire/model').SurveyResults>('survey_results', { p_session: sid }),
  surveyDelete: (row: string) => rpc<void>('survey_delete_row', { p_row: row }),
  listFsw: async (sid: string): Promise<FswRecord[]> => { const { data, error } = await supabase.from('fsw_records').select('id,finder_id,mission_id,who_id,status,rejected_ids').eq('session_id', sid).order('created_at'); if (error) throw error; return data as FswRecord[]; },
  fswRecord: (sid: string, mission: string, who: string) => rpc<string>('fsw_record', { p_session: sid, p_mission: mission, p_who: who }),
  fswAnswer: (rec: string, yes: boolean) => rpc<void>('fsw_answer', { p_record: rec, p_yes: yes }),
  fswSkip: (sid: string, mission: string) => rpc<void>('fsw_skip', { p_session: sid, p_mission: mission }),
  igCard: (sid: string) => rpc<IgCard>('ig_my_card', { p_session: sid }),
  igCheck: (sid: string, answers: Record<string, string>) => rpc<IgCard>('ig_check', { p_session: sid, p_answers: answers }),
  listIgResults: async (sid: string): Promise<{ participant_id: string; ok: number; total: number; done: boolean; locked: boolean; tries: number }[]> => { const { data, error } = await supabase.from('ig_results').select('participant_id,ok,total,done,locked,tries').eq('session_id', sid); if (error) throw error; return data as never; },
  rpCard: (sid: string) => rpc<RpCard>('rp_my_card', { p_session: sid }),
  rpStart: (sid: string) => rpc<RpCard>('rp_start', { p_session: sid }),
  rpNext: (sid: string) => rpc<RpCard>('rp_next_stage', { p_session: sid }),
  rpFinish: (sid: string) => rpc<RpCard>('rp_finish', { p_session: sid }),
  rpSelf: (sid: string, rating: number, text: string) => rpc<RpCard>('rp_submit_self', { p_session: sid, p_rating: rating, p_text: text }),
  rpPeer: (sid: string, ratings: Record<string, number>, text: string) => rpc<RpCard>('rp_submit_peer', { p_session: sid, p_ratings: ratings, p_text: text }),
  rpTeacherRate: (sid: string, participant: string, value: string) => rpc<void>('rp_teacher_rate', { p_session: sid, p_participant: participant, p_value: value }),
  listRpEvals: async (sid: string): Promise<{ kind: 'self' | 'peer' | 'teacher'; by_participant: string | null; target_participant: string; rating: Record<string, number | string>; body: string }[]> => { const { data, error } = await supabase.from('rp_evals').select('kind,by_participant,target_participant,rating,body').eq('session_id', sid); if (error) throw error; return data as never; },
  rpReflect: (sid: string, text: string) => rpc<RpCard>('rp_submit_reflection', { p_session: sid, p_text: text }),
  listRp: async (sid: string): Promise<{ participant_id: string; step: string; stage: number; reflection: string | null }[]> => { const { data, error } = await supabase.from('rp_progress').select('participant_id,step,stage,reflection').eq('session_id', sid); if (error) throw error; return data as never; },
  mbOpen: (sid: string) => rpc<MbView>('mb_open', { p_session: sid }),
  mbCheckPairs: (sid: string, links: Record<string, string>) => rpc<MbView>('mb_check_pairs', { p_session: sid, p_links: links }),
  mbPlaceTile: (sid: string, tile: string) => rpc<MbView>('mb_place_tile', { p_session: sid, p_tile: tile }),
  mbCheckSentence: (sid: string, item: string, slots: number[]) => rpc<MbView>('mb_check_sentence', { p_session: sid, p_item: item, p_slots: slots }),
  mbNextSentence: (sid: string) => rpc<MbView>('mb_next_sentence', { p_session: sid }),
  mbSort: (sid: string, item: string, cat: string) => rpc<MbView>('mb_sort', { p_session: sid, p_item: item, p_cat: cat }),
  mbFlip: (sid: string, index: number) => rpc<MbView>('mb_flip', { p_session: sid, p_index: index }),
  listMb: async (sid: string): Promise<{ owner_id: string; kind: string; done: boolean; out: boolean; wrong: number; checks: number; points: number; bonus: number }[]> => { const { data, error } = await supabase.from('mb_state').select('owner_id,kind,done,out,wrong,checks,points,bonus').eq('session_id', sid); if (error) throw error; return data as never; },
  setAvatar: (sid: string, avatar: string) => rpc<void>('set_avatar', { p_session: sid, p_avatar: avatar }),
  sendMessage: (sid: string, to: string | null, kind: 'announce' | 'positive' | 'corrective' | 'custom', body: string) => rpc<void>('send_message', { p_session: sid, p_to: to, p_kind: kind, p_body: body }),
  myMessages: (sid: string) => rpc<{ id: number; kind: string; body: string; private: boolean; at: string }[]>('my_messages', { p_session: sid }),
  adjustTimer: (sid: string, seconds: number) => rpc<void>('adjust_timer', { p_session: sid, p_seconds: seconds }),
  setRankingVisible: (sid: string, visible: boolean) => rpc<void>('set_ranking_visible', { p_session: sid, p_visible: visible }),
  myProgression: () => rpc<Progression>('my_progression', {}),
  listLessons: async (): Promise<LessonRow[]> => { const { data, error } = await supabase.from('lessons').select('id,title,status,audit_status,generator_kind,version,updated_at,created_at').neq('status', 'archived').order('updated_at', { ascending: false }); if (error) throw error; return data as LessonRow[]; },
  getLesson: async (id: string): Promise<LessonFull> => { const { data, error } = await supabase.from('lessons').select('*').eq('id', id).single(); if (error) throw error; return data as LessonFull; },
  saveLesson: async (id: string | null, title: string, source: string, lesson: Lesson, audit: AuditReport): Promise<string> => rpc<string>('save_lesson', { p_id: id, p_title: title, p_source: source, p_structure: lesson, p_audit: audit, p_registry_version: lesson.registryVersion + '+production', p_generator: lesson.generator.kind }),
  setLessonStatus: (id: string, status: 'draft' | 'approved' | 'archived') => rpc<void>('set_lesson_status', { p_id: id, p_status: status }),
  duplicateLesson: (id: string) => rpc<string>('duplicate_lesson', { p_id: id }),
  deleteLesson: async (id: string) => { const { error } = await supabase.from('lessons').delete().eq('id', id); if (error) throw error; },
  startLessonRun: (lesson: string, session: string | null) => rpc<string>('start_lesson_run', { p_lesson: lesson, p_session: session }),
  recordLessonStage: (run: string, stage: string, state: 'pending' | 'running' | 'done' | 'skipped') => rpc<void>('record_lesson_stage', { p_run: run, p_stage: stage, p_state: state }),
  endLessonRun: (run: string, status: 'completed' | 'abandoned') => rpc<void>('end_lesson_run', { p_run: run, p_status: status }),
  listLessonRuns: async (lesson: string): Promise<LessonRun[]> => { const { data, error } = await supabase.from('lesson_runs').select('*').eq('lesson_id', lesson).order('started_at', { ascending: false }).limit(10); if (error) throw error; return data as LessonRun[]; },
  startSession: (id: string) => rpc<void>('start_session', { p_session: id }),
  goToQuestion: (id: string, index: number) => rpc<void>('go_to_question', { p_session: id, p_index: index }),
  closeQuestion: (id: string) => rpc<void>('close_question', { p_session: id }),
  revealQuestion: (id: string) => rpc<void>('reveal_question', { p_session: id }),
  lockSession: (id: string, locked: boolean) => rpc<void>('lock_session', { p_session: id, p_locked: locked }),
  endSession: (id: string) => rpc<void>('end_session', { p_session: id }),
  removeParticipant: (sid: string, pid: string) => rpc<void>('remove_participant', { p_session: sid, p_participant: pid }),
  awardPoints: (sid: string, pid: string, points: number) => rpc<void>('award_points', { p_session: sid, p_participant: pid, p_points: points }),
  setGroups: (sid: string, plan: unknown) => rpc<void>('set_groups', { p_session: sid, p_plan: plan }),
  listGroups: async (sid: string): Promise<GroupRow[]> => {
    const [g, m] = await Promise.all([supabase.from('groups').select('id,label,kind').eq('session_id', sid).order('created_at'), supabase.from('group_members').select('group_id,participant_id,role').eq('session_id', sid)]);
    if (g.error) throw g.error; if (m.error) throw m.error;
    return (g.data as any[]).map(x => ({ id: x.id, label: x.label, kind: x.kind, members: (m.data as any[]).filter(y => y.group_id === x.id).map(y => ({ participant: y.participant_id, role: y.role })) }));
  },
  ivGet: (sid: string) => rpc<{ group: string | null; state?: IvView }>('iv_get', { p_session: sid }),
  ivAct: (sid: string, action: 'next' | 'switch' | 'note', arg: Record<string, unknown> = {}) => rpc<IvView>('iv_act', { p_session: sid, p_action: action, p_arg: arg }),
  ivStates: async (sid: string): Promise<{ group_id: string; state: Record<string, any> }[]> => { const { data, error } = await supabase.from('iv_state').select('group_id,state').eq('session_id', sid); if (error) throw error; return (data ?? []) as never; },
  setSpotlight: (sid: string, participant: string | null) => rpc<void>('set_spotlight', { p_session: sid, p_participant: participant }),
  setRuntime: (sid: string, patch: Record<string, unknown>) => rpc<void>('set_runtime', { p_session: sid, p_patch: patch }),
  // board (shared by teacher and learners; rules are enforced by the database functions)
  listBoard: async (sid: string): Promise<BoardItem[]> => { const { data, error } = await supabase.from('board_items').select('id,author_id,parent_id,category,body,approved,created_at').eq('session_id', sid).is('deleted_at', null).order('created_at'); if (error) throw error; return data as BoardItem[]; },
  boardAdd: (sid: string, body: string, category: string | null, parent: string | null = null) => rpc<string>('board_add_item', { p_session: sid, p_body: body, p_category: category, p_parent: parent }),
  boardSetParent: (id: string, parent: string | null) => rpc<void>('board_set_parent', { p_item: id, p_parent: parent }),
  boardEdit: (id: string, body: string) => rpc<void>('board_edit_item', { p_item: id, p_body: body }),
  boardApprove: (id: string, approved: boolean) => rpc<void>('board_approve_item', { p_item: id, p_approved: approved }),
  boardMove: (id: string, category: string | null) => rpc<void>('board_move_item', { p_item: id, p_category: category }),
  boardDelete: (id: string) => rpc<void>('board_delete_item', { p_item: id }),
  // learner
  join: (code: string, name: string) => rpc<{ ok: boolean; error?: string; session_id?: string; participant_id?: string; display_name?: string }>('join_session', { p_code: code, p_name: name }),
  myState: (sid: string) => rpc<MyState>('get_my_state', { p_session: sid }),
  submit: (sid: string, item: string, answer: unknown) => rpc<{ accepted: boolean; reason?: string; correct?: boolean; points?: number; explanation?: string; closed?: boolean }>('submit_answer', { p_session: sid, p_item: item, p_answer: answer }),
  submissions: async (sid: string): Promise<{ participant_id: string; item_id: string; is_correct: boolean | null; method: string | null; points: number }[]> => { const { data, error } = await supabase.from('submissions').select('participant_id,item_id,is_correct,method,points').eq('session_id', sid); if (error) throw error; return (data ?? []) as never; },
  reveals: (sid: string) => rpc<Reveal[]>('get_reveals', { p_session: sid }),
  leaderboard: (sid: string) => rpc<{ visible: boolean; rows: LeaderRow[] }>('get_leaderboard', { p_session: sid }),
  raiseHand: (sid: string, kind: 'ans' | 'resp') => rpc<void>('raise_hand', { p_session: sid, p_kind: kind }),
};

export function subscribeSession(sid: string, onChange: () => void) {
  const ch = supabase.channel('session-' + sid);
  for (const table of ['sessions', 'participants', 'submissions', 'score_events', 'board_items', 'survey_rows', 'fsw_records']) {
    ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: table === 'sessions' ? `id=eq.${sid}` : `session_id=eq.${sid}` }, onChange);
  }
  ch.subscribe();
  return () => { void supabase.removeChannel(ch); };
}

export const ERROR_TEXT: Record<string, string> = {
  invalid_rating: 'Choose a rating from the list.', rate_every_criterion: 'Rate every item first.', comment_required: 'Write a short comment.', not_finished: 'That learner has not finished yet.', rating_not_enabled: 'Ratings are not turned on for this role-play.', cycle: 'An idea cannot go under its own branch.', invalid_parent: 'That idea is not available.', not_a_mind_map: 'This board is not a mind map.',
  invalid_avatar: 'Pick one of the avatars in the list.', too_many_messages: 'Too many messages. Wait a moment.', no_running_timer: 'There is no running timer to change.',
  no_team_yet: 'Your teacher has not put you in a team yet.', invalid_link: 'That link is not valid. Try again.', invalid_move: 'That move is not allowed.', invalid_tile: 'That tile cannot be placed.', invalid_card: 'That card cannot be flipped.', invalid_slots: 'The sentence is not complete.', sentence_closed: 'This sentence is finished.', not_current_sentence: 'That is not the current sentence.', cannot_advance: 'Finish this sentence first.', nothing_to_check: 'Make at least one link first.',
  invalid_code: 'That code was not found. Check it with your teacher.', invalid_name: 'Enter a name (1–20 characters).', session_locked: 'This session is locked. Ask your teacher.',
  session_full: 'This session is full.', too_many_attempts: 'Too many tries. Wait a few minutes.', removed_from_session: 'You were removed from this session.',
  submissions_closed: 'This question is closed.', time_is_up: 'Time is up.', already_answered: 'You already answered this one.', not_the_chosen_learner: 'Only the chosen learner answers this one.', not_your_turn: 'It is not your turn to move on.', no_partner_yet: 'You do not have a partner yet.', paused: 'The class is paused.', not_started: 'The activity has not started yet.',
  session_not_live: 'The session is not running.', board_locked: 'The board is locked by your teacher.', not_allowed: 'Your teacher has turned this off.', too_many_items: 'You have added the maximum number of ideas.', empty_answer: 'Choose or type an answer first.',
};

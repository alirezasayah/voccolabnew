export type QType = 'mc' | 'ms' | 'tf' | 'sc' | 'sa';
export interface Option { id: string; t: string }
export interface Blank { id: string; acc: string }
export interface Question {
  id: string; type: QType; text: string; pts: number; expl?: string;
  opts?: Option[]; correct?: string[]; tf?: boolean; accepted?: string[]; blanks?: Blank[];
  at?: 'auto' | 'text' | 'time' | 'number' | 'date'; cs?: boolean; pt?: boolean;
}
export type AnswerValue = string | boolean | string[] | null | undefined;
export interface GradeResult { ok: boolean; method: 'exact' | 'normalized' | 'format' | 'alternative' | 'missing' | 'none'; det?: boolean[] }
export type Mode = 'solo' | 'pair' | 'group' | 'class';
export interface GroupPlanInput { mode: Mode; pm: { pair?: PmCfg; group?: PmCfg } }
export interface PmCfg { assign?: 'auto' | 'manual'; random?: boolean; by?: 'size' | 'count'; size?: number; count?: number }

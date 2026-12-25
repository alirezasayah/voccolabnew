// Core data contracts of the AI Lesson Planner. JSON-serialisable on purpose (stored in lessons.structure).
export type Participation = 'individual' | 'pairwork' | 'small_groups' | 'whole_class' | 'teams' | 'teacher_led';
export type Decision = 'separate_task' | 'included_in_task' | 'teacher_led' | 'optional_extension' | 'unsupported';
export type CapStatus = 'available' | 'partially_available' | 'planned' | 'unavailable' | 'deprecated';
export type Runtime = 'prototype' | 'server';

export interface Variant { mode: Participation; prototypeMode: string; default: boolean; cooperation: string[]; interaction: string[]; workspace: string[]; teacher: string[]; student_selection: string[] }
export interface Capability {
  id: string; family: string; format?: string; name: string; description: string; purpose?: string;
  status: CapStatus; runtimes: Record<Runtime, 'available' | 'unavailable'>;
  verification?: Record<string, string | null>; participation_modes: Participation[]; variants: Variant[];
  answer_key?: boolean; hidden_information?: boolean; content_types?: string[]; settings?: Record<string, string[]>;
  shared_settings_supported?: Record<string, string[]> | null; limitations: string[]; configContract?: string; declaredOnly?: boolean;
}
export interface Registry { registryVersion: string; source: unknown; capabilities: Capability[]; sharedCapabilityLabels?: Record<string, string> }

export interface SourceStep { id: string; order: number; text: string; optional: boolean; section?: string }
export interface Needs {
  participation: Participation; cooperation: string[]; interaction: string[]; workspace: string[]; teacher: string[];
  selection: 'random' | 'teacher_selected' | 'volunteer' | 'none'; hiddenInformation: boolean; answerKey: boolean; sharedWorkspace: boolean;
  kind: string; // pedagogical kind: quiz|interview|questionnaire|infogap|roleplay|fsw|board|match|discussion|describe_guess|teacher_led|sentence_production|unknown
}
export interface AtomicAction { id: string; stepId: string; text: string; needs: Needs; optional: boolean }
export interface TaskPlan { id: string; stageType: StageType; actions: AtomicAction[]; stepIds: string[]; needs: Needs; optional: boolean }
export type StageType = 'teacher_introduction' | 'presentation' | 'elicitation' | 'interactive_task' | 'speaking_practice' | 'pairwork' | 'groupwork' | 'whole_class_activity' | 'quiz' | 'review' | 'feedback' | 'assessment' | 'optional_extension' | 'transition' | 'teacher_led';

export interface CapabilityGap { stepIds: string[]; need: string; reason: string; severity: 'critical' | 'warning' }
export interface Trace { stepId: string; text: string; meaning: string; destination: string | null; decision: Decision; explanation: string }
export interface TaskConfig { capabilityId: string; family: string; format: string; mode: string; config: Record<string, any>; contentStatus: 'complete' | 'needs_content' }
export interface Stage {
  id: string; order: number; type: StageType; title: string; optional: boolean; sourceStepIds: string[];
  teacherInstructions: string; studentInstructions: string; minutes: number;
  task: TaskConfig | null; interaction: Needs | null; completion: string;
}
export interface Lesson {
  schemaVersion: 1; title: string; sourceText: string; sourceSteps: SourceStep[]; level?: string;
  objectives: string[]; targetLanguage: string[]; stages: Stage[]; traceability: Trace[]; gaps: CapabilityGap[];
  registryVersion: string; generationVersion: string; generator: { kind: 'rule_based_baseline' | 'llm'; model?: string };
}
export interface AuditFinding { id: string; layer: string; severity: 'critical' | 'warning' | 'info'; message: string; stepId?: string; stageId?: string; repairable?: boolean }
export interface SimResult { scenario: string; stageId: string; kind: 'executed' | 'contract'; passed: boolean; detail: string }
export interface AuditReport {
  overall: 'passed' | 'passed_with_warnings' | 'needs_review' | 'failed';
  sourceCoverage: { total: number; traced: number; missing: string[] }; findings: AuditFinding[];
  simulations: SimResult[]; repairs: string[]; repairAttempts: number; remainingLimitations: string[];
}

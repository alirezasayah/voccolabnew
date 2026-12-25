// Provider boundary. The pipeline never assumes an AI provider. A real LLM provider (server-side edge function only; keys never reach the
// browser) must return the same AtomicAction[] JSON; its output is UNTRUSTED and is schema-validated here before use.
import { AtomicAction, Lesson, SourceStep } from './types';
import { decompose, splitSteps } from './interpreter';
import { validate, Schema } from './schema';
export interface LessonProvider { kind: Lesson['generator']['kind']; model?: string; analyse(source: string): Promise<{ steps: SourceStep[]; actions: AtomicAction[] }> }
export const RuleBasedProvider: LessonProvider = { kind: 'rule_based_baseline', async analyse(source) { const steps = splitSteps(source); return { steps, actions: decompose(steps) }; } };
const needsS: Schema = { type: 'object', required: ['participation', 'kind', 'cooperation', 'interaction', 'workspace', 'teacher', 'selection', 'hiddenInformation', 'answerKey', 'sharedWorkspace'], properties: { participation: { enum: ['individual', 'pairwork', 'small_groups', 'whole_class', 'teams', 'teacher_led'] }, kind: { type: 'string', minLength: 1 }, selection: { enum: ['random', 'teacher_selected', 'volunteer', 'none'] }, hiddenInformation: { type: 'boolean' }, answerKey: { type: 'boolean' }, sharedWorkspace: { type: 'boolean' } } };
export const PROVIDER_OUTPUT_SCHEMA: Schema = { type: 'object', required: ['steps', 'actions'], properties: {
  steps: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'order', 'text', 'optional'], properties: { id: { type: 'string', minLength: 1 }, order: { type: 'number' }, text: { type: 'string', minLength: 1 }, optional: { type: 'boolean' } } } },
  actions: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'stepId', 'text', 'needs', 'optional'], properties: { id: { type: 'string', minLength: 1 }, stepId: { type: 'string', minLength: 1 }, text: { type: 'string', minLength: 1 }, needs: needsS, optional: { type: 'boolean' } } } } } };
export function validateProviderOutput(o: unknown): string[] {
  const e = validate(o, PROVIDER_OUTPUT_SCHEMA); if (e.length) return e;
  const x = o as { steps: SourceStep[]; actions: AtomicAction[] }, ids = new Set(x.steps.map(s => s.id));
  return x.actions.filter(a => !ids.has(a.stepId)).map(a => `action ${a.id} references unknown step ${a.stepId}`);
}

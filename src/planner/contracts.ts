// Configuration contracts for generated tasks. Shapes mirror the real prototype activity objects (newAct / newQ / K.* in
// reference/prototype/class-contest.html) and are validated against tests/fixture_prototype_library.json in tests/planner.
import { Schema, validate } from './schema';
const str1: Schema = { type: 'string', minLength: 1 };
const idText: Schema = { type: 'object', required: ['id', 't'], properties: { id: str1, t: str1 } };
const base = (c: Schema): Schema => ({ type: 'object', required: ['title', 'c', 'mode'], properties: { title: str1, instr: { type: 'string' }, level: { type: 'string' }, mode: { enum: ['solo', 'pair', 'group', 'class'] }, c } });
export const CONTRACTS: Record<string, Schema> = {
  ac_quiz: { ...base({ type: 'object', required: ['qs'], properties: { qs: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'type', 'text', 'pts'], properties: { id: str1, type: { enum: ['mc', 'ms', 'tf', 'sa', 'sc'] }, text: str1, pts: { type: 'number', minimum: 0 }, expl: { type: 'string' } } } } } }),
    required: ['title', 'c', 'mode', 'set'] },
  interview: base({ type: 'object', required: ['setA'], properties: { setA: { type: 'array', minItems: 1, items: idText } } }),
  questionnaire: base({ type: 'object', required: ['qs'], properties: { qs: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'text'], properties: { id: str1, text: str1 } } } } }),
  fsw: base({ type: 'object', required: ['missions'], properties: { missions: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'text'], properties: { id: str1, text: str1 } } } } }),
  infogap: base({ type: 'object', required: ['task', 'fields'], properties: { task: str1, fields: { type: 'array', minItems: 2, items: { type: 'object', required: ['id', 'label', 'value', 'owner'], properties: { id: str1, label: str1, value: str1, owner: { enum: ['A', 'B'] } } } } } }),
  roleplay: base({ type: 'object', required: ['scenario', 'roles'], properties: { scenario: str1, roles: { type: 'array', minItems: 2, items: { type: 'object', required: ['name'], properties: { name: str1 } } } } }),
  board: base({ type: 'object', required: ['type', 'perms'], properties: { type: { enum: ['mind', 'cloud', 'bullet', 'number', 'cat'] }, topic: { type: 'string' }, prompt: { type: 'string' }, perms: { type: 'object' } } }),
  mpairs: base({ type: 'object', required: ['pairs'], properties: { pairs: { type: 'array', minItems: 2 } } }),
  domino: base({ type: 'object', required: ['cards'], properties: { cards: { type: 'array', minItems: 2 } } }),
  sbuild: base({ type: 'object', required: ['items'], properties: { items: { type: 'array', minItems: 1 } } }),
  sortit: base({ type: 'object', required: ['cats'], properties: { cats: { type: 'array', minItems: 2 } } }),
  memory: base({ type: 'object', required: ['pairs'], properties: { pairs: { type: 'array', minItems: 2 } } })
};
/** Semantic rules a JSON schema cannot express (answer key consistency, role-private info). */
export function semanticErrors(contract: string, cfg: any): string[] {
  const e: string[] = [];
  if (contract === 'ac_quiz') (cfg.c.qs || []).forEach((q: any, i: number) => {
    const p = `q${i + 1}`;
    if ((q.type === 'mc' || q.type === 'ms')) {
      if (!Array.isArray(q.opts) || q.opts.length < 2) e.push(`${p}: needs at least 2 options`);
      else { const ids = q.opts.map((o: any) => o.id); if (!Array.isArray(q.correct) || !q.correct.length) e.push(`${p}: no correct option`); else if (q.correct.some((c: string) => !ids.includes(c))) e.push(`${p}: correct option id not among options`); if (q.type === 'mc' && q.correct && q.correct.length !== 1) e.push(`${p}: multiple choice needs exactly one correct option`); if (new Set(q.opts.map((o: any) => String(o.t).trim().toLowerCase())).size !== q.opts.length) e.push(`${p}: duplicate options`); }
    }
    if (q.type === 'tf' && typeof q.tf !== 'boolean') e.push(`${p}: true/false needs a boolean key`);
    if (q.type === 'sa' && !(q.accepted || []).some((a: string) => String(a).trim())) e.push(`${p}: short answer needs an accepted answer`);
  });
  if (contract === 'infogap') { const o = new Set((cfg.c.fields || []).map((f: any) => f.owner)); if (!(o.has('A') && o.has('B'))) e.push('information gap: both partners must own at least one field'); }
  return e;
}
export function validateConfig(contract: string | undefined, cfg: unknown): string[] {
  if (!contract || !CONTRACTS[contract]) return [`no contract registered for "${contract}"`];
  const errs = validate(cfg, CONTRACTS[contract]);
  return errs.length ? errs : semanticErrors(contract, cfg);
}

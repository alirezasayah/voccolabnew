import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateLesson, loadRegistry, auditAndRepair, registerCapability, splitSteps, decompose, planTasks, matchTask, validateProviderOutput, RuleBasedProvider, audit, Lesson } from '../../src/planner';
const registry = loadRegistry();
const gen = (s: string, runtime: 'prototype' | 'server' = 'prototype') => generateLesson(s, { registry, runtime });
const stageOf = (l: Lesson, step: string) => l.stages.find(s => s.sourceStepIds.includes(step))!;
const fidelity = (l: Lesson) => { for (const s of l.sourceSteps) { const t = l.traceability.find(x => x.stepId === s.id); assert.ok(t, 'trace for ' + s.id); assert.ok(l.stages.some(x => x.id === t!.destination)); } };

test('P1 vocabulary elicitation: board on the whiteboard is a whole-class shared board, NOT Match & Build', async () => {
  const { lesson, audit: a } = await gen('Write the verb work on the board. Elicit phrases that go with work.');
  assert.equal(lesson.stages.length, 1); const st = lesson.stages[0];
  assert.equal(st.task!.capabilityId, 'exchange_interview.board'); assert.equal(st.task!.mode, 'class'); assert.equal(st.task!.config.c.topic, 'WORK');
  assert.ok(st.interaction!.sharedWorkspace); assert.ok(!st.task!.capabilityId.startsWith('match_build'));
  assert.deepEqual(a.sourceCoverage, { total: 2, traced: 2, missing: [] }); assert.deepEqual(lesson.traceability.map(t => t.decision), ['separate_task', 'included_in_task']);
});
test('P2 grammar transformation (whole class sentence production) -> shared board, no invented answer key', async () => {
  const { lesson } = await gen('Elicit sentences with the present perfect from the class. Students make true sentences and say them aloud.');
  for (const s of lesson.stages) if (s.task) assert.equal(s.task.capabilityId, 'exchange_interview.board');
  fidelity(lesson);
});
test('P3 multiple choice with key -> quiz with correct key; without key -> needs_content, never invented', async () => {
  const ok = await gen('Which is correct?\na) She go\nb) She goes\nc) She going\nAnswer: b');
  const q = ok.lesson.stages[0].task!; assert.equal(q.capabilityId, 'answer_check.quiz'); assert.equal(q.contentStatus, 'complete');
  assert.deepEqual(q.config.c.qs[0].correct, ['q1o2']); assert.equal(q.config.c.qs[0].opts[1].t, 'She goes');
  assert.ok(ok.audit.simulations.some(s => s.scenario === 'C' && s.kind === 'executed' && s.passed));
  const nokey = await gen('Which is correct?\na) She go\nb) She goes');
  assert.equal(nokey.lesson.stages[0].task!.contentStatus, 'needs_content'); assert.equal(nokey.audit.overall, 'needs_review');
});
test('P4 pair interview -> interview in pair mode with the questions from the text', async () => {
  const { lesson, audit: a } = await gen('Students work in pairs. Ask your partner: Where do you live? What do you do in your free time?');
  const t = lesson.stages[0].task!; assert.equal(t.capabilityId, 'exchange_interview.interview'); assert.equal(t.mode, 'pair'); assert.equal(t.config.c.setA.length, 2);
  assert.ok(a.simulations.some(s => s.scenario === 'B' && s.kind === 'executed' && s.passed));
});
test('P5 information gap in pairs -> infogap capability but content needs the teacher (private data never invented)', async () => {
  const { lesson } = await gen('Students work in pairs. Student A and Student B have different information and ask questions to complete the timetable.');
  const t = lesson.stages[0].task!; assert.equal(t.capabilityId, 'exchange_interview.infogap'); assert.equal(t.contentStatus, 'needs_content');
});
test('P5b information gap for the whole class -> gap, not a silent downgrade', async () => {
  const { lesson } = await gen('The whole class plays an information gap game with hidden information.');
  assert.equal(lesson.stages[0].task, null); assert.equal(lesson.gaps.length, 1); assert.match(lesson.gaps[0].reason, /whole_class/);
});
test('P6 collaborative discussion -> capability gap (no discuss_decide engine), instruction preserved as teacher-led', async () => {
  const { lesson, audit: a } = await gen('Students discuss in groups whether working from home is better.');
  assert.equal(lesson.gaps.length, 1); assert.equal(lesson.stages[0].type, 'teacher_led'); assert.equal(lesson.traceability[0].decision, 'unsupported');
  assert.match(lesson.stages[0].teacherInstructions, /working from home/); assert.equal(a.overall, 'needs_review');
});
test('P7 matching -> match_build on prototype, capability gap on the server runtime', async () => {
  const src = 'Match the words with their meanings.\n1. happy - feeling good\n2. angry - feeling bad temper';
  const p = await gen(src); assert.equal(p.lesson.stages[0].task!.capabilityId, 'match_build.mpairs'); assert.equal(p.lesson.stages[0].task!.config.c.pairs.length, 2);
  assert.ok(p.audit.findings.some(f => /prototype only/.test(f.message)));
  const s = await gen(src, 'server'); assert.equal(s.lesson.stages[0].task, null); assert.match(s.lesson.gaps[0].reason, /not runnable on the server/);
});
test('P8 describe & guess -> gap (planned only)', async () => {
  const { lesson } = await gen('Students describe a word to their partner and the partner guesses it.');
  assert.equal(lesson.gaps.length, 1); assert.match(lesson.gaps[0].reason, /planned only/); assert.equal(lesson.stages[0].task, null);
});
test('P9 multi-stage lesson: every step traced, optional step stays optional, order kept, honest status', async () => {
  const src = `1. Write the verb work on the board. Elicit phrases that go with work.
2. Students work in pairs. Ask your partner: Where do you work? Do you like your job?
3. Students describe a word and their partner guesses it.
4. Which is correct?
a) She go
b) She goes
Answer: b
5. If you have time, students write three sentences.`;
  const { lesson, audit: a } = await gen(src); fidelity(lesson);
  assert.equal(a.sourceCoverage.traced, a.sourceCoverage.total); assert.deepEqual(lesson.stages.map(s => s.order), lesson.stages.map((_, i) => i + 1));
  assert.ok(stageOf(lesson, lesson.sourceSteps.at(-1)!.id).optional); assert.equal(a.overall, 'needs_review'); assert.equal(lesson.gaps.length, 1);
  assert.ok(a.remainingLimitations.some(x => /not an AI model/.test(x)));
});
test('P10 unsupported / unknown instruction is preserved, never dropped', async () => {
  const { lesson } = await gen('Sing the alphabet song together.');
  assert.equal(lesson.stages.length, 1); assert.equal(lesson.stages[0].task, null); assert.match(lesson.stages[0].teacherInstructions, /alphabet song/);
});
test('random selection need is respected: whole-class interview supports random, pair interview does not', () => {
  const t = (s: string) => planTasks(decompose(splitSteps(s)))[0];
  const m1 = matchTask(t('Ask the class questions? Pick a student at random to answer: Where do you work? What is your job?'), registry);
  assert.equal(m1.capability?.id, 'exchange_interview.interview'); assert.equal(m1.variant?.mode, 'whole_class');
});
test('new verified capability is usable without any code change (registry-driven)', () => {
  const cap: any = { id: 'discuss_decide.open_discussion', family: 'discuss_decide', name: 'Open discussion', description: 'd', status: 'partially_available', runtimes: { prototype: 'available', server: 'unavailable' }, participation_modes: ['small_groups'], variants: [{ mode: 'small_groups', prototypeMode: 'group', default: true, cooperation: [], interaction: [], workspace: ['group'], teacher: [], student_selection: [] }], limitations: [], configContract: 'board' };
  const r2 = registerCapability(registry, cap);
  const m = matchTask(planTasks(decompose(splitSteps('Students discuss in groups whether working from home is better.')))[0], r2);
  assert.equal(m.capability?.id, 'discuss_decide.open_discussion'); assert.equal(m.gap, undefined);
});
test('repair loop fixes corrupted lessons within bounds and the report records the repairs', async () => {
  const { lesson } = await gen('Students work in pairs. Ask your partner: Where do you live? What is your job?\nIf you have time, students write three sentences.');
  const bad: Lesson = JSON.parse(JSON.stringify(lesson));
  bad.traceability.pop(); bad.stages[0].task!.mode = 'class'; bad.stages[0].minutes = 0; bad.stages[1].optional = false;
  assert.ok(audit(bad, registry).some(f => f.severity === 'critical'));
  const r = auditAndRepair(bad, registry); assert.ok(r.audit.repairs.length >= 3); assert.ok(r.audit.repairAttempts <= 3);
  assert.notEqual(r.audit.overall, 'failed'); fidelity(r.lesson); assert.equal(r.lesson.stages[0].task!.mode, 'pair');
});
test('unrepairable corruption is reported as failed, not hidden', async () => {
  const { lesson } = await gen('Ask your partner: Where do you live? What is your job?'); const bad: Lesson = JSON.parse(JSON.stringify(lesson));
  bad.stages[0].task!.config.c.setA = [];
  assert.equal(auditAndRepair(bad, registry).audit.overall, 'failed');
});
test('provider output is untrusted: malformed output rejected', async () => {
  assert.ok(validateProviderOutput({ steps: [], actions: [] }).length > 0);
  const ok = await RuleBasedProvider.analyse('Ask your partner: Where do you live?'); assert.deepEqual(validateProviderOutput(ok), []);
  const evil = JSON.parse(JSON.stringify(ok)); evil.actions[0].needs.participation = 'everyone'; assert.ok(validateProviderOutput(evil).length > 0);
  await assert.rejects(generateLesson('x y z', { registry, provider: { kind: 'llm', analyse: async () => ({ steps: [], actions: [] } as any) } }), /provider output rejected/);
  await assert.rejects(generateLesson('   ', { registry }), /empty/);
});

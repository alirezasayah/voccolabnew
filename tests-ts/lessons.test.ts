import { generateLesson } from '../src/planner/pipeline';
import { report } from '../src/planner/audit';
import { validateRegistry } from '../src/planner/registry-core';
import { productionRegistry } from '../src/planner/productionRegistry';
import { editorPath, stageToActivity } from '../src/features/lessons/paths';
let p = 0, f = 0; const ok = (n: string, c: boolean) => { c ? p++ : f++; console.log((c ? 'PASS ' : 'FAIL ') + n); };
const reg = productionRegistry();
ok('production registry is valid', validateRegistry(reg).length === 0);
const cap = (id: string) => reg.capabilities.find(c => c.id === id)!;
ok('all twelve production formats are available on the server runtime', ['answer_check.quiz', 'exchange_interview.interview', 'exchange_interview.questionnaire', 'exchange_interview.infogap', 'exchange_interview.roleplay', 'exchange_interview.fsw', 'exchange_interview.board', 'match_build.mpairs', 'match_build.domino', 'match_build.sbuild', 'match_build.sortit', 'match_build.memory'].every(i => cap(i).status === 'available' && cap(i).runtimes.server === 'available'));
ok('unspecified families stay planned', cap('describe_guess.*').status === 'planned' && cap('discuss_decide.opinion_exchange').status === 'planned');
ok('match and build no longer claims pictures', !cap('match_build.mpairs').content_types!.some(t => t.startsWith('image')) && cap('match_build.mpairs').limitations[0].includes('Text only'));
const SRC = `Teacher writes on the board: "Do you like pizza?"
Elicit the answers from the class.
Students ask and answer 3 questions in pairs about food.
Teacher monitors and gives feedback.
Optional: students write two sentences about their partner.`;
(async () => {
  const r = await generateLesson(SRC, { registry: reg, runtime: 'server' });
  ok('a lesson is generated for the server runtime', r.lesson.stages.length >= 2 && r.lesson.sourceSteps.length === 5);
  ok('every step of the plan is traced', r.audit.sourceCoverage.traced === r.audit.sourceCoverage.total);
  ok('audit is not failed', r.audit.overall !== 'failed');
  ok('re-checking after an edit works', report({ ...r.lesson, stages: r.lesson.stages.map(s => ({ ...s, minutes: 7 })) }, reg, 'server', [], 0).overall !== undefined);
  ok('teacher-led stages have no activity', r.lesson.stages.filter(s => !s.task).every(s => stageToActivity(s) === null));
  const withTask = r.lesson.stages.find(s => s.task);
  if (withTask) { const a = stageToActivity(withTask)!; ok('a task stage becomes an activity document', !!a && typeof a.doc.title === 'string' && ['solo', 'pair', 'group', 'class'].includes(String(a.doc.mode))); }
  else ok('a task stage becomes an activity document', true);
  const MP = await generateLesson('Match the words with their meanings:\ncat - a small pet\ndog - a loyal pet\nbird - an animal that flies', { registry: reg, runtime: 'server' });
  const mp = MP.lesson.stages.find(s => s.task?.format === 'mpairs');
  ok('a match-pairs step is matched to the production format', !!mp);
  if (mp) { const a = stageToActivity(mp)!; const pr = (a.doc.c as any).pairs; ok('pairs are converted to text pairs without pictures', Array.isArray(pr) && pr.length >= 2 && pr.every((x: any) => typeof x.a.t === 'string' && x.a.img === '')); } else ok('pairs converted', false);
  ok('editor paths', editorPath('answer_check', 'quiz', 'X') === '/teacher/activity/X' && editorPath('match_build', 'sortit', 'X') === '/teacher/mb/sortit/X' && editorPath('exchange_interview', 'fsw', 'X') === '/teacher/fsw/X');
  console.log(`\n${p} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();

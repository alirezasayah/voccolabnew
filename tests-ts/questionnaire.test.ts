import { answerOk, blankQuestionnaire, questionnaireIssues, rowComplete, summarise, type QuestionnaireContent } from '../src/features/questionnaire/model';
let p = 0, f = 0; const ok = (n: string, c: boolean) => { c ? p++ : f++; console.log((c ? 'PASS ' : 'FAIL ') + n); };
const c: QuestionnaireContent = { resp: 2, auto: false, qs: [
  { id: 'a', text: 'Wake?', type: 'text', opts: '' }, { id: 'b', text: 'Breakfast?', type: 'yesno', opts: '' }, { id: 'c', text: 'Travel', type: 'choice', opts: 'Bus, Car, Walk' },
  { id: 'd', text: 'Sleep', type: 'number', opts: '' }, { id: 'e', text: 'Hobbies', type: 'multi', opts: 'Music, Sport' }] };
ok('blank questionnaire has issues (empty question)', questionnaireIssues(blankQuestionnaire().c).length === 1);
ok('valid questionnaire has no issues', questionnaireIssues(c).length === 0);
ok('choice needs two options', questionnaireIssues({ ...c, qs: [{ id: 'x', text: 't', type: 'choice', opts: 'one' }] }).length === 1);
ok('respondents 0 and 11 are refused', questionnaireIssues({ ...c, resp: 0 }).length === 1 && questionnaireIssues({ ...c, resp: 11 }).length === 1);
ok('more than 20 questions refused', questionnaireIssues({ ...c, qs: Array.from({ length: 21 }, (_, i) => ({ id: 'q' + i, text: 't', type: 'text' as const, opts: '' })) }).length === 1);
ok('answerOk per type', answerOk(c.qs[1], 'yes') && !answerOk(c.qs[1], 'maybe') && answerOk(c.qs[2], 'Car') && !answerOk(c.qs[2], 'Plane') && answerOk(c.qs[3], '7.5') && !answerOk(c.qs[3], 'lots') && answerOk(c.qs[4], ['Music']) && !answerOk(c.qs[4], ['Chess']) && !answerOk(c.qs[0], '  '));
const rows = [{ answers: { a: '7', b: 'yes', c: 'Bus', d: '8', e: ['Music', 'Sport'] } }, { answers: { a: '8', b: 'no', c: 'Bus', d: '6', e: ['Music'] } }, { answers: { b: 'yes' } }];
ok('rowComplete', rowComplete(c, rows[0]) && !rowComplete(c, rows[2]));
const s = summarise(c, rows);
ok('yes/no counts', s[1].counts.find(x => x.label === 'yes')!.n === 2 && s[1].counts.find(x => x.label === 'no')!.n === 1 && s[1].answered === 3);
ok('choice counts include unused options as 0', s[2].counts.find(x => x.label === 'Bus')!.n === 2 && s[2].counts.find(x => x.label === 'Walk')!.n === 0);
ok('number average', s[3].average === 7);
ok('multi counts', s[4].counts.find(x => x.label === 'Music')!.n === 2 && s[4].counts.find(x => x.label === 'Sport')!.n === 1);
ok('text samples', s[0].samples.length === 2);
console.log(`${p} passed, ${f} failed`); process.exit(f ? 1 : 0);

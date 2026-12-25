// Three-way differential test: prototype (browser) vs TypeScript engine vs SQL cc_grade().
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gradeAnswer } from '../src/engine/grading';
import type { Question } from '../src/engine/types';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright') as any;

const O = [{ id: 'o1', t: 'a' }, { id: 'o2', t: 'b' }, { id: 'o3', t: 'c' }];
const cases: { q: Question; a: any }[] = [];
const add = (q: Partial<Question>, answers: any[]) => answers.forEach(a => cases.push({ q: { id: 'x', text: 't', pts: 10, ...q } as Question, a }));
add({ type: 'mc', opts: O, correct: ['o2'] }, ['o2', 'o1', '', null, undefined]);
add({ type: 'ms', opts: O, correct: ['o1', 'o3'] }, [['o1', 'o3'], ['o3', 'o1'], ['o1'], ['o1', 'o2', 'o3'], [], ['o1', 'o1'], null]);
add({ type: 'tf', tf: false }, [false, true, null, 'false']);
add({ type: 'tf', tf: true }, [true, false]);
const sa = ['went', 'WENT', ' went. ', 'Went!', '‘went’', 'wen t', '', '  ', 'gone', 'GONE', 'go', 'wènt', 'went\u00A0', 'w\u0435nt'];
add({ type: 'sa', accepted: ['went', 'gone'], cs: false }, sa);
add({ type: 'sa', accepted: ['Went'], cs: true }, ['Went', 'went', ' Went. ']);
add({ type: 'sa', accepted: ['15:30'], at: 'auto' }, ['15:30', '3:30pm', '3.30 PM', '1530', '15.30', '3:30 am', '25:00', '15:3', '03:30 p.m.']);
add({ type: 'sa', accepted: ['1.234'], at: 'number' }, ['1.234', '1,234', '1234', '1 234', '1.2345', 'abc']);
add({ type: 'sa', accepted: ['1,234'], at: 'number' }, ['1,234', '1.234', '1234', '1 234', '1,23']);
add({ type: 'sa', accepted: ['12.5'], at: 'number' }, ['12.5', '12,5', ' 12.50', '1,2.5']);
add({ type: 'sa', accepted: ['“Hello”, she said.'], at: 'text' }, ['"Hello", she said', 'hello she said', '“hello”, she said.']);
add({ type: 'sa', accepted: ['café', 'coffee'] }, ['cafe', 'café', 'cafe\u0301', 'COFFEE', 'ﬃ']);
add({ type: 'sa', accepted: ['x - y'] }, ['x – y', 'x — y', 'x - y', 'x-y']);
add({ type: 'sc', blanks: [{ id: 'b1', acc: 'do|finish' }, { id: 'b2', acc: 'at night' }] }, [['do', 'at night'], ['Finish', 'AT NIGHT.'], ['do'], ['do', ''], ['make', 'at night'], [], ['do', 'at night', 'x']]);
const dates = ['5 March 2024', '5th March', '05/03/2024', '2024-03-05', 'Tuesday 5 March', 'March 5', '5 Mar', '6 March', 'Sept 3', 'Wed 5 March 2024'];
add({ type: 'sa', accepted: ['5 March 2024'], at: 'date' }, dates);
add({ type: 'sa', accepted: ['3 September'], at: 'date' }, dates);
// randomised mutations of text answers
const rnd = (() => { let s = 12345; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
const base = ['Went to school.', 'He plays tennis', "It's raining", 'Yes, I do!'];
for (let i = 0; i < 60; i++) {
  const b = base[i % base.length]; let m = b;
  if (rnd() < .4) m = m.toUpperCase(); if (rnd() < .4) m = ' ' + m + ' '; if (rnd() < .3) m = m.replace(/[.!]$/, ''); if (rnd() < .3) m = m.replace(/'/g, '’'); if (rnd() < .2) m = m.replace(/ /g, '  ');
  add({ type: 'sa', accepted: [b], cs: rnd() < .3 }, [m]);
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const html = readFileSync(new URL('../../class-contest.html', import.meta.url), 'utf8');
  await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>' + html + '</body></html>');
  const proto: any[] = await p.evaluate((cs: any[]) => cs.map(c => { const r = gradeD(c.q, c.a); return { ok: !!r.ok, method: r.method }; }), cases);
  await b.close();
  const ts = cases.map(c => { const r = gradeAnswer(c.q, c.a); return { ok: !!r.ok, method: r.method }; });
  // SQL
  const esc = (v: any) => "'" + JSON.stringify(v === undefined ? null : v).replace(/'/g, "''") + "'::jsonb";
  const sql = cases.map(c => { const q = c.q as any; const k = { type: q.type, correct: q.correct, tf: q.tf, accepted: q.accepted, blanks: q.blanks, at: q.at, cs: q.cs, pt: q.pt };
    return `select (public.cc_grade(${esc(k)}, ${esc(c.a)})->>'ok') || '|' || (public.cc_grade(${esc(k)}, ${esc(c.a)})->>'method');`; }).join('\n');
  const out = execFileSync('psql', ['-U', 'root', '-d', process.env.CC_DB || 'cc_diff', '-tA', '-q', '-X'], { input: sql }).toString().trim().split('\n');
  let tsBad = 0, sqlBad = 0, sqlDate = 0, shown = 0;
  cases.forEach((c, i) => {
    const pr = proto[i], t = ts[i], [sok, smeth] = out[i].split('|');
    const same = (x: { ok: boolean; method: string }) => x.ok === pr.ok && (!pr.ok || x.method === pr.method);
    if (!same(t)) { tsBad++; if (shown++ < 8) console.log('TS≠PROTO', JSON.stringify(c.q.accepted ?? c.q.correct), JSON.stringify(c.a), pr, t); }
    const sr = { ok: sok === 'true', method: smeth };
    if (!same(sr)) { if ((c.q as any).at === 'date') sqlDate++; else { sqlBad++; if (shown++ < 12) console.log('SQL≠PROTO', JSON.stringify(c.q), JSON.stringify(c.a), pr, sr); } }
  });
  console.log(`cases=${cases.length} ts_mismatches=${tsBad} sql_mismatches(non-date)=${sqlBad} sql_date_gaps(documented)=${sqlDate}`);
  process.exit(tsBad || sqlBad ? 1 : 0);
})();

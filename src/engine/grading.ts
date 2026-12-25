// Pure answer validation. Ported from the prototype (class-contest.html: bnorm / matchAns / gradeD) and checked against it
// by tests/differential.mjs. The same order is implemented in SQL (public.cc_grade) for authoritative server-side scoring.
import type { AnswerValue, GradeResult, Question } from './types';

export function bnorm(s: unknown, cs: boolean, pt: boolean): string {
  let t = String(s ?? '').normalize('NFKC').replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim();
  if (pt) t = t.replace(/^['"\s]+|[\s.,;:!?'"]+$/g, '');
  return cs ? t : t.toLocaleLowerCase();
}
export function pTime(s: string): number | null {
  const m = String(s).normalize('NFKC').trim().toLowerCase().match(/^(\d{1,2})\s*[:.h]?\s*(\d{2})\s*(?:(a|p)\.?m\.?)?$/);
  if (!m) return null;
  let h = +m[1]; const mi = +m[2];
  if (mi > 59) return null;
  if (m[3]) { if (h < 1 || h > 12) return null; h = (h % 12) + (m[3] === 'p' ? 12 : 0); } else if (h > 23) return null;
  return h * 60 + mi;
}
const GROUPED = /^\d{1,3}(?:[.,\s]\d{3})+$/;
export function pNum(s: string, grouped: boolean): number | null {
  s = String(s).normalize('NFKC').replace(/\u00A0/g, ' ').trim();
  if (/^-?\d+$/.test(s)) return +s;
  if (grouped) return GROUPED.test(s) ? +s.replace(/[.,\s]/g, '') : null;
  s = s.replace(/\s/g, '');
  if (/^-?\d+[.,]\d+$/.test(s)) return +s.replace(',', '.');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return +s.replace(/,/g, '');
  return null;
}
const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const DAYS = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
interface PDate { d: number; mo: number; y: number | null; wd: number | null }
export function pDate(s0: string): PDate | null {
  const s = String(s0).normalize('NFKC').toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/[,.]/g, ' ').replace(/\bof\b/g, ' ').trim();
  let d: number | null = null, mo: number | null = null, y: number | null = null, wd: number | null = null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/))) { d = +m[1]; mo = +m[2]; if (m[3]) y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; }
  else {
    for (const t of s.split(/\s+/)) {
      if (!t) continue;
      if (/^\d+$/.test(t)) { if (t.length <= 2) d = +t; else if (t.length === 4) y = +t; else return null; }
      else {
        const mi = MONTHS.findIndex(x => t === x || t === x.slice(0, 3) || (t === 'sept' && x === 'september'));
        const di = DAYS.findIndex(x => t === x || t === x.slice(0, 3) || t === 'tues' || t === 'thur' || (t === 'thurs' && x === 'thursday'));
        if (mi >= 0) mo = mi + 1; else if (di >= 0) wd = di; else if (t === 'tues') wd = 2; else if (t === 'thur' || t === 'thurs') wd = 4; else return null;
      }
    }
  }
  if (!d || !mo || d > 31 || mo > 12) return null;
  return { d, mo, y, wd };
}
function fmtEq(at: string, g: string, k: string): boolean {
  if (at === 'time') { const a = pTime(g), b = pTime(k); return a != null && a === b; }
  if (at === 'number') { const gr = GROUPED.test(String(k).trim()), a = pNum(g, gr), b = pNum(k, gr); return a != null && a === b; }
  if (at === 'date') {
    const a = pDate(g), b = pDate(k);
    return !!a && !!b && a.d === b.d && a.mo === b.mo && (a.y == null || b.y == null || a.y === b.y) && (a.wd == null || b.wd == null || a.wd === b.wd);
  }
  return false;
}
export const resolveType = (key: string, at?: string): string => (at && at !== 'auto' ? at : /^\d{1,2}:\d{2}(\s*[ap]\.?m\.?)?$/i.test(String(key).trim()) ? 'time' : 'text');
export interface Spec { key: string; alts?: string[]; at?: string; cs?: boolean; pt?: boolean }
export function matchAns(given: unknown, spec: Spec): { ok: boolean; method: GradeResult['method'] } {
  const g = String(given ?? '');
  if (!g.trim()) return { ok: false, method: 'missing' };
  const key = String(spec.key ?? ''), cs = !!spec.cs, pt = spec.pt !== false, nz = (x: string) => bnorm(x, cs, pt), at = resolveType(key, spec.at);
  if (g === key) return { ok: true, method: 'exact' };
  if (nz(g) === nz(key)) return { ok: true, method: 'normalized' };
  if (at !== 'text' && fmtEq(at, g, key)) return { ok: true, method: 'format' };
  for (const a0 of spec.alts || []) {
    const a = String(a0).trim();
    if (!a) continue;
    if (g === a || nz(g) === nz(a) || (at !== 'text' && fmtEq(at, g, a))) return { ok: true, method: 'alternative' };
  }
  return { ok: false, method: 'none' };
}
const MRANK: Record<string, number> = { exact: 0, normalized: 1, format: 2, alternative: 3 };
export function gradeAnswer(q: Question, a: AnswerValue): GradeResult {
  if (q.type === 'mc') return { ok: !!a && q.correct?.[0] === a, method: 'exact' };
  if (q.type === 'ms') {
    const s = new Set(Array.isArray(a) ? a : []);
    return { ok: s.size > 0 && s.size === (q.correct || []).length && (q.correct || []).every(x => s.has(x)), method: 'exact' };
  }
  if (q.type === 'tf') return { ok: a === q.tf, method: 'exact' };
  if (q.type === 'sa') {
    const l = (q.accepted || []).filter(x => x.trim());
    return matchAns(a, { key: l[0] || '', alts: l.slice(1), at: q.at, cs: q.cs, pt: q.pt !== false });
  }
  if (q.type === 'sc') {
    const det = (q.blanks || []).map((b, i) => {
      const l = b.acc.split('|').map(x => x.trim()).filter(Boolean);
      return matchAns(((a as string[]) || [])[i], { key: l[0] || '', alts: l.slice(1), at: q.at, cs: q.cs, pt: q.pt !== false });
    });
    const ok = det.every(x => x.ok);
    return { ok, method: ok ? (det.reduce((m, x) => (MRANK[x.method] > MRANK[m] ? x.method : m), 'exact' as string) as GradeResult['method']) : 'none', det: det.map(x => x.ok) };
  }
  return { ok: false, method: 'none' };
}
export function hasAnswer(q: Question, a: AnswerValue): boolean {
  if (q.type === 'ms') return Array.isArray(a) && a.length > 0;
  if (q.type === 'tf') return typeof a === 'boolean';
  if (q.type === 'sc') return Array.isArray(a) && a.length >= (q.blanks || []).length && (q.blanks || []).every((_, i) => String(a[i] || '').trim());
  if (q.type === 'sa') return !!String(a || '').trim();
  return !!a;
}

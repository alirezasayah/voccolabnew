import type { LeaderRow } from '../../lib/types';
/** CSV with a header row; cells that start with = + - @ are prefixed so spreadsheets never run them as formulas. */
export function leaderCsv(rows: LeaderRow[]): string {
  const cell = (v: string | number) => { let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  return ['Rank,Name,Points', ...rows.map(r => [r.rank, r.name, r.points].map(cell).join(','))].join('\n');
}


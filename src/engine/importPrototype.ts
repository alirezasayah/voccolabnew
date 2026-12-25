// Maps an activity exported from the single-file prototype ("Export library (JSON)") to the rows the server expects.
// The prototype document is stored unchanged as the version content, so nothing authored is lost.
export interface ProtoActivity { id?: string; fam: 'ac' | 'ex' | 'mb'; fmt: string; title?: string; instr?: string; status?: string; ex?: number; [k: string]: unknown }
export interface ImportRow { family: 'answer_check' | 'exchange_interview' | 'match_build'; format: string; content: Record<string, unknown>; ready: boolean; warnings: string[] }
const FAMILY = { ac: 'answer_check', ex: 'exchange_interview', mb: 'match_build' } as const;
const MB = new Set(['mpairs', 'domino', 'sbuild', 'sortit', 'memory']);
const EX = new Set(['interview', 'questionnaire', 'infogap', 'roleplay', 'fsw', 'board', 'opinion', 'open_discussion', 'debate', 'advice', 'prediction', 'decision']);
export function importLibrary(json: unknown): { rows: ImportRow[]; errors: string[] } {
  const errors: string[] = [], rows: ImportRow[] = [];
  const d = json as { format?: string; version?: number; activities?: ProtoActivity[] };
  if (!d || d.format !== 'class-contest-library' || !Array.isArray(d.activities)) return { rows, errors: ['Not a Class Contest library export'] };
  if (d.version !== 1) errors.push(`Unsupported export version ${d.version}`);
  d.activities.forEach((a, i) => {
    const warnings: string[] = [];
    const fam = a.fam && FAMILY[a.fam];
    if (!fam) { errors.push(`#${i + 1}: unknown family "${a.fam}"`); return; }
    const okFmt = fam === 'answer_check' ? a.fmt === 'quiz' : fam === 'match_build' ? MB.has(a.fmt) : EX.has(a.fmt);
    if (!okFmt) { errors.push(`#${i + 1} "${a.title}": unknown format "${a.fmt}" for ${fam}`); return; }
    const content = JSON.parse(JSON.stringify(a)) as Record<string, unknown>;
    delete content.id; delete content.ex;
    const bigImages = JSON.stringify(content).match(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{400000,}/g);
    if (bigImages) warnings.push('Contains images over ~300 KB; upload them to Storage instead of embedding.');
    rows.push({ family: fam, format: a.fmt, content, ready: a.status === 'ready', warnings });
  });
  return { rows, errors };
}

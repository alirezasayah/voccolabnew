// The capability list for the PRODUCTION runtime (Supabase). The generated registry describes the prototype; this overlay states what the
// production app can actually run today and points at the evidence. Anything not listed here keeps the generated status (planned / unavailable).
import raw from './registry/capabilities.generated.json';
import type { Capability, Registry } from './types';
const EVIDENCE = 'supabase/tests/10-20 (local PostgreSQL) + rolled-back runs on the real Supabase project';
const PRODUCTION_FORMATS: Record<string, string[]> = {
  'exchange_interview.infogap': [], 'exchange_interview.roleplay': [],
  'match_build.mpairs': ['Text only: pictures on cards are not available in the production app yet.'], 'match_build.domino': ['Text only: pictures on cards are not available in the production app yet.'],
  'match_build.sbuild': [], 'match_build.sortit': ['Text only: pictures on cards are not available in the production app yet.'], 'match_build.memory': ['Text only: pictures on cards are not available in the production app yet.'],
};
export function productionRegistry(): Registry {
  const base = raw as unknown as Registry;
  const capabilities = base.capabilities.map((c): Capability => {
    const extra = PRODUCTION_FORMATS[c.id];
    if (extra) return { ...c, status: 'available', runtimes: { ...c.runtimes, server: 'available' }, verification: { ...(c.verification ?? {}), server: EVIDENCE }, content_types: (c.content_types ?? []).filter(t => !t.startsWith('image')), limitations: extra };
    if (c.id === 'lesson_stage.teacher_led') return { ...c, runtimes: { ...c.runtimes, server: 'available' }, limitations: ['A stage the teacher performs live. It is listed and timed in the lesson run; it is not an interactive task.'] };
    if (c.runtimes.server === 'available') return { ...c, verification: { ...(c.verification ?? {}), server: (c.verification?.server as string | null) ?? EVIDENCE } };
    return c;
  });
  return { ...base, capabilities };
}

/* Backend connection check. The production app asks the Node server whether it AND its PostgreSQL database are reachable.
   Nothing here ever falls back to the prototype: a failure is returned to the caller and shown as a connection error. */
export type DatabaseState = 'up' | 'down' | 'not_configured' | 'driver_missing' | 'schema_missing';
export type BackendState =
  | { kind: 'up'; database: 'up'; build?: string }
  | { kind: 'error'; reason: 'unreachable' | 'timeout' | 'bad_response' | 'degraded'; database?: DatabaseState; httpStatus?: number; build?: string; mode?: 'supabase' };

/** Base URL of the Node API. Empty string means "same origin as this page" (the normal deployment). */
export const API_BASE: string = ((import.meta as any).env?.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/* Supabase mode (Bolt Database or any Supabase project): used when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.
   The browser talks to Supabase directly (the anon key is public by design; the service_role key is never used here).
   Reachability is checked against the Supabase auth health endpoint. This proves the service answers, not that the schema is installed. */
const env: Record<string, string | undefined> = (import.meta as any).env ?? {};
export const SUPABASE_URL = env.VITE_SUPABASE_URL?.replace(/\/$/, '');
export const SUPABASE_KEY = env.VITE_SUPABASE_ANON_KEY;
export const supabaseMode = Boolean(SUPABASE_URL && SUPABASE_KEY && !SUPABASE_URL.includes('YOUR-PROJECT'));

export async function checkBackend(timeoutMs = 6000, fetchImpl: typeof fetch = fetch, supa: { url: string; key: string } | null = supabaseMode ? { url: SUPABASE_URL!, key: SUPABASE_KEY! } : null): Promise<BackendState> {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    if (supa) {
      const r = await fetchImpl(supa.url + '/auth/v1/health', { signal: ctl.signal, cache: 'no-store', headers: { apikey: supa.key } });
      if (r.ok) return { kind: 'up', database: 'up' };
      return { kind: 'error', reason: 'degraded', httpStatus: r.status, mode: 'supabase' };
    }
    const r = await fetchImpl(API_BASE + '/api/health', { signal: ctl.signal, cache: 'no-store' });
    let body: any = null;
    try { body = await r.json(); } catch { /* not JSON */ }
    if (!body || typeof body !== 'object' || !('status' in body)) return { kind: 'error', reason: 'bad_response', httpStatus: r.status };
    if (r.ok && body.status === 'ok' && body.database === 'up') return { kind: 'up', database: 'up', build: body.build };
    return { kind: 'error', reason: 'degraded', database: body.database as DatabaseState, httpStatus: r.status, build: body.build };
  } catch (e: any) {
    return { kind: 'error', reason: e && e.name === 'AbortError' ? 'timeout' : 'unreachable', mode: supa ? 'supabase' : undefined };
  } finally { clearTimeout(timer); }
}

export function describe(s: Extract<BackendState, { kind: 'error' }>): { title: string; detail: string } {
  if (s.mode === 'supabase') {
    if (s.reason === 'unreachable') return { title: 'Cannot reach the database service', detail: 'The Supabase project did not answer. Check your internet connection and that VITE_SUPABASE_URL is correct.' };
    if (s.reason === 'timeout') return { title: 'The database service took too long to answer', detail: 'Try again in a moment.' };
    return { title: 'The database service is not ready', detail: 'Supabase answered with HTTP ' + (s.httpStatus ?? '?') + '. Check that VITE_SUPABASE_ANON_KEY belongs to this project.' };
  }
  if (s.reason === 'unreachable') return { title: 'Cannot reach the server', detail: 'The application server did not answer. Check your internet connection. If you run the server yourself, make sure it is started.' };
  if (s.reason === 'timeout') return { title: 'The server took too long to answer', detail: 'The server did not respond in time. Try again in a moment.' };
  if (s.reason === 'bad_response') return { title: 'The server answered, but not as expected', detail: 'The address may point at something other than the VOCCO Lab server (HTTP ' + (s.httpStatus ?? '?') + ').' };
  const d: Record<string, string> = {
    down: 'The server is running but cannot connect to its PostgreSQL database.',
    not_configured: 'The server is running but no database is configured (DATABASE_URL is not set).',
    driver_missing: 'The server is running but has no PostgreSQL driver installed, so the database cannot be checked.',
    schema_missing: 'The server reached PostgreSQL, but the VOCCO Lab tables are not installed. Apply the migrations in supabase/migrations.',
  };
  return { title: 'The server is not ready', detail: d[s.database ?? ''] ?? 'The server reports a problem with its database.' };
}

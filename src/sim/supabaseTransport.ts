import { createClient } from '@supabase/supabase-js';
import type { SimTransport, StudentHandle, SubmitResult } from './runner';

/** Each virtual student is a separate, real anonymous Supabase user (its own client, not persisted in the browser).
 *  The anon key is public; the service_role key is never used. Note: Supabase limits anonymous sign-ins per hour per IP. */
export function supabaseTransport(url: string, anonKey: string): SimTransport {
  const clients = new Map<string, ReturnType<typeof createClient>>();
  return {
    async createStudent(name) {
      const c = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      const { data, error } = await c.auth.signInAnonymously({ options: { data: { simulated: true, name } } });
      if (error || !data.user) throw new Error(error?.message ?? 'anonymous sign-in failed');
      clients.set(data.user.id, c); return { id: data.user.id } as StudentHandle;
    },
    async join(h, code, name) {
      const { data, error } = await clients.get(h.id)!.rpc('join_session', { p_code: code, p_name: name });
      if (error) throw new Error(error.message); if (!data?.ok) throw new Error('join refused: ' + data?.error);
      return { participantId: data.participant_id, displayName: data.display_name };
    },
    async submit(h, sid, item, answer) {
      const { data, error } = await clients.get(h.id)!.rpc('submit_answer', { p_session: sid, p_item: item, p_answer: answer });
      if (error) throw new Error(error.message); return data as SubmitResult;
    },
    async dispose() { await Promise.all([...clients.values()].map(c => c.auth.signOut().catch(() => undefined))); clients.clear(); },
  };
}

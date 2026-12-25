import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session as AuthSession } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface Ctx { session: AuthSession | null; loading: boolean; isTeacher: boolean; signIn(e: string, p: string): Promise<string | null>; signUp(e: string, p: string, name: string): Promise<string | null>; signOut(): Promise<void>; ensureLearner(): Promise<string | null> }
const AuthCtx = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [isTeacher, setTeacher] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    // Teacher status comes from the server (profiles row + non-anonymous), never from client state.
    if (!session || session.user.is_anonymous) { setTeacher(false); return; }
    supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle().then(({ data }) => setTeacher(!!data && ['teacher', 'admin'].includes(data.role)));
  }, [session]);
  const value: Ctx = {
    session, loading, isTeacher,
    signIn: async (email, password) => { const { error } = await supabase.auth.signInWithPassword({ email, password }); return error?.message ?? null; },
    signUp: async (email, password, name) => { const { error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } }); return error?.message ?? null; },
    signOut: async () => { await supabase.auth.signOut(); },
    // Learners are anonymous Supabase users: a persistent identity without an account. Requires "Allow anonymous sign-ins" in Supabase.
    ensureLearner: async () => { if (session) return null; const { error } = await supabase.auth.signInAnonymously(); return error?.message ?? null; },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

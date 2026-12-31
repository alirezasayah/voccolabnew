// Mock of @supabase/supabase-js for rendering the real React screens offline.
const M = () => window.__MOCK || {};
const chain = (table) => { const q = { table }; const p = { select: () => p, eq: () => p, neq: () => p, is: () => p, not: () => p, gte: () => p, lte: () => p, contains: () => p, ilike: () => p, match: () => p, in: () => p, order: () => p, limit: () => p, single: () => Promise.resolve({ data: (M().tables||{})[table]?.[0] ?? null, error: null }), maybeSingle: () => Promise.resolve({ data: (M().tables||{})[table]?.[0] ?? null, error: null }),
  then: (res, rej) => Promise.resolve({ data: (M().tables||{})[table] ?? [], error: null }).then(res, rej), insert: () => p, update: () => p, delete: () => p, upsert: () => p }; return p; };
export const createClient = () => ({
  rpc: async (name, args) => { const v = (M().rpc||{})[name]; const data = typeof v === 'function' ? v(args) : v; (window.__CALLS ||= []).push([name, args]); return { data: data === undefined ? null : data, error: null }; },
  from: chain,
  auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 't@t.t' } } } }), getUser: async () => ({ data: { user: { id: 'u1', email: 't@t.t' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signInAnonymously: async () => ({ data: {}, error: null }), signOut: async () => ({}) },
  channel: () => { const c = { on: () => c, subscribe: () => c }; return c; }, removeChannel: () => {},
});

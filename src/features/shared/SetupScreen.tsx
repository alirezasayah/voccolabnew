export function SetupScreen() {
  return (
    <main className="center card" data-cc="data-layer-missing" style={{ maxWidth: 560, margin: '48px auto' }}>
      <h1>The server is reachable, but the data layer is not set up</h1>
      <p>The Node server and PostgreSQL database answered, but the teacher and student interface has no working connection to the classroom data yet. Nothing can be saved or run from here.</p>
      <p>This quiz scaffold was written for the Supabase client library. The Node.js API that replaces it (sign-in, sessions, live communication) is <b>not implemented yet</b>, so there is no login on this page and none is faked.</p>
      <p>If you run a Supabase-compatible stack yourself, set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (see <code>.env.example</code>). Otherwise wait for the API phase in <code>docs/INTEGRATION_STATUS.md</code>.</p>
    </main>
  );
}

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { checkBackend, describe, type BackendState } from '../lib/backend';

/* Everything in the production app sits behind this gate. If the backend or its database is not reachable the person sees this
   error and nothing else. There is deliberately no fallback to the prototype and no cached "offline" mode. */
export function ConnectionGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BackendState | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async () => { setBusy(true); const s = await checkBackend(); setState(s); setBusy(false); }, []);
  useEffect(() => { run(); }, [run]);
  /* while connected, keep watching: a server that goes away mid-lesson is shown as an error, not hidden */
  useEffect(() => {
    if (!state || state.kind !== 'up') return;
    const t = setInterval(async () => { const s = await checkBackend(4000); if (s.kind !== 'up') setState(s); }, 20000);
    return () => clearInterval(t);
  }, [state]);

  if (!state) return <main className="center" data-cc="conn-checking" role="status"><p>Connecting to the server…</p></main>;
  if (state.kind === 'up') return <>{children}</>;
  const d = describe(state);
  return (
    <main className="center card" data-cc="conn-error" role="alert" style={{ maxWidth: 560, margin: '48px auto' }}>
      <h1>{d.title}</h1>
      <p>{d.detail}</p>
      <p className="mu">VOCCO Lab cannot run without its server and database. Nothing is saved or shown from a previous visit.</p>
      <button className="pri" data-cc="conn-retry" onClick={run} disabled={busy}>{busy ? 'Trying…' : 'Try again'}</button>
      <p className="mu" style={{ marginTop: 16 }}>Technical detail: {state.reason}{state.database ? ' / database ' + state.database : ''}{state.httpStatus ? ' / HTTP ' + state.httpStatus : ''}{state.build ? ' / build ' + state.build : ''}</p>
      <p className="mu">The classroom prototype is a separate offline demo with no accounts or saved data: <a href="/prototype/">open the prototype</a>.</p>
    </main>
  );
}

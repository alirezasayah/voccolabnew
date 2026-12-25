# ENVIRONMENT VARIABLES
| Name | Where | Secret? | Meaning |
|---|---|---|---|
| `VITE_SUPABASE_URL` | browser build | no | Project URL from Supabase → Project Settings → API |
| `VITE_SUPABASE_ANON_KEY` | browser build | no (public, protected by RLS) | The *anon/publishable* key |

**Never** put the `service_role` / secret key in any `VITE_*` variable, in `src/`, or in a file committed to the repo; anything `VITE_*` is shipped to every browser. The app currently needs no server-side secret. If an Edge Function is added later, its secrets belong in Supabase function secrets.
If the two variables are missing, the app shows a setup screen instead of failing silently.

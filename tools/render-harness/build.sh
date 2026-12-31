#!/bin/bash
# Bundles the real React screens with a stubbed Supabase/router so they can be rendered offline in headless Chromium.
# Needs: esbuild, react, react-dom (e.g. NODE_PATH=/opt/npm-tools/node_modules) and Playwright for page.sh.
cd "$(dirname "$0")"
ESB=${ESBUILD:-esbuild}
$ESB entry.tsx --bundle --outfile=out.js --jsx=automatic --loader:.png=dataurl --alias:@supabase/supabase-js=./supa.js --alias:react-router-dom=./router.js --define:import.meta.env.VITE_SUPABASE_URL='"http://x.test"' --define:import.meta.env.VITE_SUPABASE_ANON_KEY='"k"' --define:import.meta.env.DEV=false --define:import.meta.env.MODE='"test"' --define:process.env.NODE_ENV='"development"' --log-level=warning

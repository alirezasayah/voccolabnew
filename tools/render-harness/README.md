# Render harness

Renders the real React screens (student phone, teacher live screen, library, editors) in headless Chromium with a fake Supabase, so layout and runtime errors can be checked without a network.

    NODE_PATH=/opt/npm-tools/node_modules ESBUILD=/opt/npm-tools/node_modules/.bin/esbuild tools/render-harness/build.sh
    NODE_PATH=$(npm root -g):/opt/npm-tools/node_modules tools/render-harness/page.sh play out.png 390 780 mock_fb.js

Screens: play, live, home, quiz, board, fsw, infogap, interview, matchbuild, questionnaire, roleplay. The mock files set `window.__MOCK` (rpc results and table rows) and `window.__PARAMS`.

What it proves: components mount, no runtime errors, layout with the real stylesheets. What it does not prove: real Supabase calls, realtime, multiple devices.

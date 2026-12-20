// Builds public/index.html from the unchanged prototype (src-prototype/class-contest.html) + the live layer.
// Only one prototype line is patched (the 12-learner cap becomes CC_CONFIG.maxLearners). The build fails if the patch target is missing.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let h = fs.readFileSync(path.join(root, 'src-prototype/class-contest.html'), 'utf8');
const patches = [[
  "if(S.parts.length>=12){d.err='This class is full (12 learners).';return}",
  "const MAXL=(window.CC_CONFIG&&+window.CC_CONFIG.maxLearners)||30;if(S.parts.length>=MAXL){d.err='This class is full ('+MAXL+' learners).';return}"
]];
for (const [a, b] of patches) { if (!h.includes(a)) throw new Error('patch target not found: ' + a.slice(0, 50)); h = h.replace(a, b); }
const head = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n';
// the prototype is a head/body fragment; keep it as-is and append the live layer last so it can wrap renderAll
const out = head + h + '\n<script src="config.js"></script>\n<script src="live.js"></script>\n</body></html>\n';
fs.writeFileSync(path.join(root, 'public/index.html'), out);
console.log('public/index.html written,', out.length, 'bytes');

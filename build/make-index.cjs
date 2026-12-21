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

// ---- VOCCO Lab brand layer (applied to the BUILT page only; src-prototype/ stays the untouched reference) ----
// 1) avatars: wherever the prototype shows initials in a circle, show the learner's avatar image when one was chosen (name -> avatar map CCAVS).
const nInit = (h.match(/esc\(initials\((\w+)\.name\)\)/g) || []).length;
if (nInit < 8) throw new Error('avatar patch: expected >= 8 initials call sites, found ' + nInit);
h = h.replace(/esc\(initials\((\w+)\.name\)\)/g, 'avh($1.name)');
const initDef = 'const initials=';
if (!h.includes(initDef)) throw new Error('patch target not found: const initials=');
h = h.replace(initDef, "const CCAVS=window.CCAVS=window.CCAVS||{};const avh=n=>CCAVS[n]?'<img class=\"avimg\" src=\"'+esc(CCAVS[n])+'\" alt=\"\">':esc(initials(n));\n" + initDef);
// 2) name, logo, fonts, palette
h = h.replace(/Class Contest/g, 'VOCCO Lab');
const logoRe = /const LOGO='<svg[^\n]*<\/svg>';/;
if (!logoRe.test(h)) throw new Error('patch target not found: LOGO');
h = h.replace(logoRe, "const LOGO='<img src=\"brand/vocco-symbol.png\" width=\"30\" height=\"30\" alt=\"VOCCO Lab\" style=\"object-fit:contain\">';");
h = h.replace('family=Poppins:wght@400;500;600;700;800&family=Vazirmatn:wght@400;600;700', 'family=Inter:wght@400;500;600;700;800&family=Vazirmatn:wght@400;600;700');
h = h.replace(/'Poppins'/g, "'Inter'");
const COLORS = [['#FF5A4F', '#813FFF'], ['#c53f36', '#5b25c4'], ['#0F1B3D', '#171321'], ['#1B2C63', '#35136F'], ['#14224b', '#221736'], ['#16264f', '#241A3C'], ['#1d2f63', '#2C1F4D'],
  ['#22305f', '#2E2250'], ['#33457f', '#4A3578'], ['#0b1531', '#120D1F'], ['#14214A', '#1D1530'], ['#6A4CFF', '#813FFF'], ['#FFC83D', '#FFC857'], ['#1FA971', '#38C98B'],
  ['#F2F4FA', '#F8F7FC'], ['#DFE3F1', '#E6E1F3'], ['#66719B', '#6F6890']];
for (const [a, b] of COLORS) h = h.replace(new RegExp(a, 'gi'), b);

// 3) vocabulary: teacher navigation + learner-facing coins wording (display strings only; no logic/ids/data keys change)
const VOC = [
  ["['lib','Activity Library']", "['lib','Challenge Library']"], ["['cc','Control Center']", "['cc','Lab Control']"], ["['live','Live session']", "['live','Live Arena']"],
  ['<h1>Activity Library</h1>', '<h1>Challenge Library</h1>'], ['<h1>Live session</h1>', '<h1>Live Arena</h1>'], ['<h1>Control Center</h1>', '<h1>Lab Control</h1>'],
  ['Live Class Control Center', 'Lab Control · Live class'],
  ['<span>Your points</span>', '<span>Your coins</span>'], ['<span>Team points</span>', '<span>Team coins</span>'], ['<th>Team points</th>', '<th>Team coins</th>'],
  ['<th>Points</th>', '<th>Coins</th>'], ['<h2>Points</h2>', '<h2>Coins</h2>'], ['Total points', 'Total coins']
];
h = h.split('<span>Your points</span><b>').join('<span>Your points</span><b class="coin">').split('<span>Team points</span><b>').join('<span>Team points</span><b class="coin">');
for (const [a, c] of VOC) { if (!h.includes(a)) throw new Error('vocab target not found: ' + a); h = h.split(a).join(c); }

const head = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n';
// the prototype is a head/body fragment; keep it as-is and append the live layer last so it can wrap renderAll
const out = head + h + '\n<link rel="stylesheet" href="brand.css">\n<script src="config.js"></script>\n<script src="sound.js"></script>\n<script src="gamify.js"></script>\n<script src="avatar-picker.js"></script>\n<script src="live.js"></script>\n</body></html>\n';
fs.writeFileSync(path.join(root, 'public/index.html'), out);
console.log('public/index.html written,', out.length, 'bytes');

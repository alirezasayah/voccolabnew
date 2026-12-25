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
  ['#F2F4FA', '#F8F7FC'], ['#DFE3F1', '#E6E1F3'], ['#66719B', '#6F6890'],
  ['#0B1B4D', '#120D1F'], ['#2A3B73', '#4A3578'], ['#AEB9E6', '#B8B0D0'], ['#B9C3EE', '#B8B0D0'], ['#5B6699', '#6F6890'], ['#33406E', '#4A3578'], ['#9FB0E8', '#B99AFF'], ['#2A7FD4', '#4E9BFF'], ['#0A1330', '#120D1F'], ['#101C42', '#1D1530'], ['#101B45', '#1D1530'], ['#070E26', '#0d0916']];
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

// 4) student phone: name step (code already known), duplicate-name check, sample illustrations
const phJoinRe = /function phJoin\(d\)\{return shell\(\{title:'VOCCO Lab',err:d\.err,body:`[\s\S]*?foot:pbtn\('join','Join class →',d\.draft\.code&&d\.draft\.name\?'':'disabled'\)\}\)\}/;
if (!phJoinRe.test(h)) throw new Error('patch target not found: phJoin');
h = h.replace(phJoinRe, () => fs.readFileSync(path.join(__dirname, 'phjoin.js.txt'), 'utf8').trim());
const joinOld = "d.pid=joinPart(name,false);d.err='';d.draft={}}";
if (!h.includes(joinOld)) throw new Error('patch target not found: join');
h = h.replace(joinOld, "if(S.parts.some(p=>p.name.toLowerCase()==name.toLowerCase())){d.err='\\u201C'+name+'\\u201D is already used in this class. Try another name, for example \\u201C'+name+' 2\\u201D.';return}" + joinOld);
const seedOld = "if(!Array.isArray(LIB)||!LIB.length){LIB=seeds();saveLib()}";
if (!h.includes(seedOld)) throw new Error('patch target not found: seeds');
h = h.replace(seedOld, seedOld + "\nconst SEEDIMG={'Present simple check':'img/quiz.svg','Get to know your partner':'img/interview.svg','Daily routines survey':'img/survey.svg','Plan the weekend trip':'img/infogap.svg','At the café':'img/roleplay.svg','Find someone who...':'img/fsw.svg','Getting to know people':'img/board_q.svg','Making friends':'img/board_mind.svg'};\nLIB.forEach(a=>{const m=SEEDIMG[a.title];if(m&&a.ex==1){a.pre=a.pre||{};a.pre.inst=a.pre.inst||{};if(!a.pre.inst.img)a.pre.inst.img=m}});");

// 5) student-facing "pts" -> coins (labels only)
for (const [a, c] of [['Total ${S.scores[p.id]||0} pts', 'Total ${S.scores[p.id]||0} coins'], ['+${qp} pts', '+${qp} coins'], ['${TY[q.type]} · ${q.pts} pts', '${TY[q.type]} · ${q.pts} coins'], ['${S.scores[p.id]||0} pts</b>', '${S.scores[p.id]||0} coins</b>'], ["q.pts+' pts'", "q.pts+' coins'"], ['(S.scores[p.id]||0)} pts</span>', '(S.scores[p.id]||0)} coins</span>']]) { if (!h.includes(a)) throw new Error('coin label target not found: ' + a); h = h.split(a).join(c); }


// 6) presentation stage: teacher mirror, simulated phones and real phones draw teacher-led slides / modelling in the SAME fixed logical canvas (public/stage.js)
function rep(a, b) { if (!h.includes(a)) throw new Error('stage patch target not found: ' + a.slice(0, 70)); h = h.replace(a, () => b); }
rep("const PTR='<div class=\"tptr\">", "const stg=x=>'<div class=\"ccfit\"><div class=\"ccstage\" data-ccstage=\"1\">'+x+'</div></div>';\nconst PTR='<div class=\"tptr\">");
rep("return instScreen(a,S.islide,hint('Your teacher is guiding the class.'),p.id)+PTR;", "return stg(instScreen(a,S.islide,hint('Your teacher is guiding the class.'),p.id)+PTR);");
rep("return demoBar(i,n)+`<div class=\"mir\" inert>${demoInner(S.M,DEMO)}</div>`+(S.showPtr?PTR:'')}", "return stg(demoBar(i,n)+`<div class=\"mir\" inert>${demoInner(S.M,DEMO)}</div>`+(S.showPtr?PTR:''))}");
rep("<div class=\"ph pcv\" data-mode=\"mirror\">${instScreen(a,i,'')}${PTR}</div>", "<div class=\"ph pcv\" data-mode=\"mirror\">${stg(instScreen(a,i,hint('Your teacher is guiding the class.'))+PTR)}</div>");
rep("<div class=\"ph\" data-dev=\"demo\" data-mode=\"tdemo\">${demoBar(i,n)}<div class=\"mir\">${demoInner(S.M,DEMO)}</div></div>", "<div class=\"ph\" data-dev=\"demo\" data-mode=\"tdemo\">${stg(demoBar(i,n)+'<div class=\"mir\">'+demoInner(S.M,DEMO)+'</div>')}</div>");
rep("const r=ph.getBoundingClientRect();\n S.ptr={x:Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(e.clientY-r.top)/r.height)),vis:true,t:now(),",
    "const n=CCStage.norm(ph,e.clientX,e.clientY);if(!n){if(S.ptr&&S.ptr.vis){S.ptr.vis=false;updPtr()}return}\n S.ptr={x:n.x,y:n.y,ins:n.ins,cy:n.cy,vis:true,t:now(),");

// 7) sequential joining on the simulated phones: code -> name -> avatar (skippable) -> classroom (real phones do the same: public/live.js + avatar-picker.js)
rep("if(!name){d.err='Enter your name.';return}", "if(!name){d.err='Enter your name.';return}if(!/[\\p{L}\\p{N}]/u.test(name)){d.err='Use at least one letter or number in your name.';return}");
rep("d.pid=joinPart(name,false);d.err='';d.draft={}}", "d.pid=joinPart(name,false);d.err='';d.draft={};if(!d.remote&&(window.CC_CONFIG||{}).avatarPrompt!==false)d.avStep=true}");
rep(" pick(ds,d){const q=curQ(d);", " jCode(ds,d){const c=(d.draft.code||'').trim();d.err='';if(!/^\\d{6}$/.test(c)){d.err='Enter the 6-digit code from your teacher.';return}if(!S||c!==S.code){d.err='That code does not match an open class. Check the digits with your teacher.';return}if(S.phase=='done'){d.err='This class has already ended.';return}if(S.locked){d.err='Joining is locked by your teacher.';return}if(S.phase=='live'&&S.act.fam=='ex'){d.err='This session has already started.';return}d.draft.cok=true},\n jBack(ds,d){d.draft.cok=false;d.err=''},\n simAv(ds,d){const p=S.parts.find(x=>x.id==d.pid);if(p&&/^a(0[1-9]|1[0-8])$/.test(ds.id))(window.CCAVS=window.CCAVS||{})[p.name]='avatars/'+ds.id+'.png'},\n avDone(ds,d){d.avStep=false},avSkip(ds,d){const p=S.parts.find(x=>x.id==d.pid);if(p&&window.CCAVS)delete window.CCAVS[p.name];d.avStep=false},\n pick(ds,d){const q=curQ(d);");
rep("if(!p)return phJoin(d);", "if(!p)return phJoin(d);if(d.avStep)return phAvatar(d,p);");

// 8) pointer throttle: a direct update must discard the queued (older) trailing event, otherwise the cursor ends on a stale position
rep("_lp=t;ptrSet(e,false)});", "_lp=t;_le=null;ptrSet(e,false)});");

// 9) reliability: an unreadable saved library/results/decks value is backed up (cc2_corrupt_*) before the app falls back to samples; the
//    teacher is told by public/reliability.js (window.__ccCorrupt). Previously the unreadable value was silently overwritten.
rep("function load(){try{LIB=JSON.parse(localStorage.getItem('cc2_lib')||'null')}catch(e){LIB=null}",
  "function ccJson(k,fb,arr){let raw=null;try{raw=localStorage.getItem(k)}catch(e){return fb}if(raw==null||raw==='')return fb;try{const v=JSON.parse(raw);if(arr&&v!==null&&!Array.isArray(v))throw new Error('not a list');return v}catch(e){const bk='cc2_corrupt_'+k.replace('cc2_','')+'_'+Date.now();let kept=true;try{localStorage.setItem(bk,raw)}catch(_){kept=false}(window.__ccCorrupt=window.__ccCorrupt||[]).push({key:k,backup:kept?bk:null,raw:kept?null:raw,bytes:raw.length});if(kept){try{localStorage.setItem(k,JSON.stringify(fb))}catch(_){}}return fb}}\nfunction load(){LIB=ccJson('cc2_lib',null,true);");
rep("try{RES=JSON.parse(localStorage.getItem('cc2_res')||'[]')}catch(e){RES=[]}", "RES=ccJson('cc2_res',[],true);");
rep("try{BOARDS=JSON.parse(localStorage.getItem('cc2_boards')||'[]')}catch(e){BOARDS=[]}", "BOARDS=ccJson('cc2_boards',[],true);");
rep("try{SIMRES=JSON.parse(localStorage.getItem('cc2_sim')||'[]')}catch(e){SIMRES=[]}", "SIMRES=ccJson('cc2_sim',[],true);");
rep("try{DECKS=JSON.parse(localStorage.getItem('cc2_decks')||'null')}catch(e){DECKS=null}", "DECKS=ccJson('cc2_decks',null,true);");

// 10) configuration integrity (Phase 2 of docs/PRODUCT_AUDIT.md). Display/validation only; scoring and engine rules are unchanged.
//  Q1  First 3 mode scores from the reward table, so the per-question points are no longer shown as if they counted (teacher, learner, editor)
rep("q.pts+' coins'+(!free&&set.mode=='first3'?' · first 3 score':'')", "(!free&&set.mode=='first3'?'First 3 score: '+set.rew.join(' / ')+' coins':q.pts+' coins')");
rep("${TY[q.type]} · ${q.pts} coins</span>${S.qState=='open'", "${TY[q.type]} · ${S.act.set.mode=='first3'?'first 3: '+S.act.set.rew.join(' / '):q.pts} coins</span>${S.qState=='open'");
rep('<label>Points</label><input type="number" data-bind="${p}.pts" value="${esc(q.pts)}" min="1" max="100">', '<label>Points</label>${E.act&&E.act.fam==\'ac\'&&E.act.set.mode==\'first3\'?\'<div class="mu" data-cc="pts-unused">Not used in First 3 mode. Scores come from the reward table in Competition settings.</div>\':`<input type="number" data-bind="${p}.pts" value="${esc(q.pts)}" min="1" max="100">`}');
//  B7  Lab Control capacity showed a fixed 12; the real limit is CC_CONFIG.maxLearners
rep("${n} / ${S.max||12}", "${n} / ${(window.CC_CONFIG&&+window.CC_CONFIG.maxLearners)||30}");
//  B6  wording that blamed the learner when a classmate had simply won first, and a dead-end message in Find someone who
rep("<b>${sub?'Answer locked in ✓':'Time\\'s up'}</b>${sub?'':'No answer was submitted. '}", "<b>${sub?'Answer locked in ✓':(S.act.set.mode=='speed'&&S.wins.length?'Question closed':'Time\\'s up')}</b>${sub?'':(S.act.set.mode=='speed'&&S.wins.length?'A classmate answered correctly first. ':'No answer was submitted. ')}");
rep("'<div class=\"mu\">No classmates available right now. Wait for more people to join, or skip.</div>'", "'<div class=\"mu\">'+(others.length?'You have used or been refused by every classmate for this mission. Tap Skip this mission below.':'No classmates available right now. Wait for more people to join, or skip.')+'</div>'");

/* patch 11 (Phase 3.2): results rows and the report show earned points and teacher adjustments separately */
rep("<td><b>${esc(x.a)}</b></td><td>${esc(x.b)}</td></tr>`).join('')}</table>${r.agg?", "<td><b>${esc(x.a)}</b>${x.pts&&x.pts.adj?` <span class=\"mu\">(${x.pts.auto} earned ${x.pts.adj>0?'+':'−'}${Math.abs(x.pts.adj)} teacher)</span>`:''}</td><td>${esc(x.b)}</td></tr>`).join('')}</table>${r.adjustments&&r.adjustments.length?`<div class=\"mu\" style=\"margin-top:6px\">Teacher adjustments after the activity: ${r.adjustments.map(a=>esc(a.name)+' '+(a.pts>0?'+':'−')+Math.abs(a.pts)+' ('+new Date(a.at).toLocaleTimeString()+')').join(' · ')}</div>`:''}${r.agg?");
rep("`<td><b>${x.score}</b></td>`:''}<td>${esc(x.contrib)}</td>", "`<td><b>${x.score}</b>${x.adj?` <span class=\"mu\">(${x.score-x.adj} earned ${x.adj>0?'+':'−'}${Math.abs(x.adj)} teacher)</span>`:''}</td>`:''}<td>${esc(x.contrib)}</td>");

/* patch 12 (F1 ranking privacy): the editor says what "Show ranking" does and that live competition needs it */
rep("${chk('a.set.lb',s.lb,'Show ranking to learners')}${m!='free'?chk('a.set.comp',s.comp!==false,'Show live competition progress to learners')", "${chk('a.set.lb',s.lb,'Show ranking to learners')}<div class=\"mu\" data-cc=\"lb-note\" style=\"margin:-2px 0 8px 26px;font-size:12px\">${s.lb?'On: learners see a public leaderboard with names and scores.':'Off: each learner sees only their own score and progress. You always see the full ranking and every result.'}</div>${m!='free'?chk('a.set.comp',s.comp!==false,'Show live competition progress to learners'+(s.lb?'':' (hidden while ranking is off)'))");

/* patch 13 (F2 participation settings): correctness, participation and bonus are three separate awards; participation can require a real attempt */
rep("let pts=0,place=null;\n if(ok){if(set.mode=='speed'){if(!S.wins.length){pts=+q.pts+bonus();S.wins.push(pid);place=1}}", "let pts=0,place=null,bon=0;\n if(ok){if(set.mode=='speed'){if(!S.wins.length){pts=+q.pts;bon=bonus();S.wins.push(pid);place=1}}");
rep("if(cls&&S.act.pm.class.scoring===false)pts=0;\n S.subs[q.id][pid]={ans,ok,pts,t:now(),place,method:gr.method,det:gr.det};REW.award({key:'ans:'+q.id+':'+pid,pid,pts,type:'answer'});if(capActive(S.act,'reward','participation'))REW.award({key:'part:'+q.id+':'+pid,pid,pts:+S.act.cap.reward.participation,type:'participation'});", "if(cls&&S.act.pm.class.scoring===false){pts=0;bon=0}\n const pw=capActive(S.act,'reward','participation')?(window.CCPart?CCPart.check(pid,q,ans,ok):{ok:true}):null;\n S.subs[q.id][pid]={ans,ok,pts:pts+bon,t:now(),place,method:gr.method,det:gr.det,part:pw&&pw.ok?+S.act.cap.reward.participation:0,partWhy:pw&&!pw.ok?pw.why:''};REW.award({key:'ans:'+q.id+':'+pid,pid,pts,type:'answer'});if(bon)REW.award({key:'bon:'+q.id+':'+pid,pid,pts:bon,type:'bonus'});if(pw&&pw.ok)REW.award({key:'part:'+q.id+':'+pid,pid,pts:+S.act.cap.reward.participation,type:'participation'});");
rep("<span class=\"pts\">+${qp} coins</span>`}</div>${showKey", "<span class=\"pts\">+${qp} coins</span>`}${sub&&sub.part?`<span class=\"pts\" style=\"opacity:.8\">+${sub.part} participation</span>`:''}</div>${showKey");
rep("fs.push(f('participation',k=='ac'?'Points for every answer given':'Points for every turn spoken'));", "fs.push(f('participation',k=='ac'?'Participation points per answer':'Points for every turn spoken'));\n   if(k=='ac'&&cs(a,'reward','participation')&&+rw.participation>0)fs.push(`<div class='grow' data-cc='part-rule' style='min-width:260px'>${lab('Participation points are given',sel(P+'reward.partRule',rw.partRule||'every',[['every','for every answer submitted'],['meaningful','only for a real attempt']]))}</div>`+((rw.partRule||'every')=='meaningful'?`<div class='grow' style='min-width:170px'>${lab('A real attempt takes at least (seconds)',num(P+'reward.partMin',rw.partMin==null?3:rw.partMin))}</div><div class='grow' style='min-width:170px'>${lab('Stop after this many wrong answers in a row (0 = never)',num(P+'reward.partStreak',rw.partStreak==null?4:rw.partStreak))}</div>`:''));");
rep("k=='ac'?'Question points are set on each question. These are extra.':", "k=='ac'?'Correctness points are set on each question. Participation points are separate and can be given to a wrong answer. A speed bonus is separate too. The results keep the three apart. Coins already earned are never taken away by a wrong answer.':");
rep("<td><b>${x.score}</b>${x.adj?", "<td><b>${x.score}</b>${x.by&&(x.by.participation||x.by.bonus)?` <span class=\"mu\">(answers ${x.by.answer||0}${x.by.participation?' · participation '+x.by.participation:''}${x.by.bonus?' · bonus '+x.by.bonus:''})</span>`:''}${x.adj?");

/* patch 14 (F3 groups of three): roles are no longer fixed to two values */
rep("roles:Object.fromEntries(mem.map((id,j)=>[id,j%2?'B':'A']))", "roles:CCTrio.assign(mem,S.act)");
rep("const role=c.roles[g.roles[pid]=='B'?1:0],n=c.stages", "const role=c.roles[CCTrio.ri(g.roles[pid],c.roles.length)],n=c.stages");
rep("{const other=a.c.roles[g.roles[d.pid]=='B'?0:1];String(other.priv||'').split('\\n').map(x=>x.trim()).filter(x=>x.length>3).forEach(x=>{if(tx.includes(x)){const k=d.pid+x;if(!S.leaks.includes(k))S.leaks.push(k)}})}", "{const own=CCTrio.ri(g.roles[d.pid],a.c.roles.length);a.c.roles.forEach((other,oi)=>{if(oi==own)return;String(other.priv||'').split('\\n').map(x=>x.trim()).filter(x=>x.length>3).forEach(x=>{if(tx.includes(x)){const k=d.pid+x;if(!S.leaks.includes(k))S.leaks.push(k)}})})}");
rep("const roleLbl=(a,role)=>a.fmt=='infogap'?(role=='A'?a.c.rA:a.c.rB):a.fmt=='roleplay'?(a.c.roles[role=='A'?0:1]||{}).name:", "const roleLbl=(a,role)=>a.fmt=='infogap'?(role=='A'?a.c.rA:role=='B'?a.c.rB:(a.c.rC||'Role C')):a.fmt=='roleplay'?(a.c.roles[CCTrio.ri(role,a.c.roles.length)]||{}).name:");
rep("r=c.roles[g&&g.roles[pid]=='B'?1:0],n=c.stages", "r=c.roles[CCTrio.ri(g&&g.roles[pid],c.roles.length)],n=c.stages");
rep("(f=='infogap'?(g.roles[p.id]=='A'?a.c.rA:a.c.rB):f=='roleplay'?a.c.roles[g.roles[p.id]=='A'?0:1].name:'Partner '+g.roles[p.id])", "(f=='infogap'||f=='roleplay'?roleLbl(a,g.roles[p.id]):'Partner '+g.roles[p.id])");
rep("const roleName=f=='infogap'?(role=='A'?a.c.rA:a.c.rB):f=='roleplay'?a.c.roles[role=='A'?0:1].name:'';", "const roleName=(f=='infogap'||f=='roleplay')?roleLbl(a,role):'';");
rep("return phIntro(a,roleName,'Ask '+pn+' for the missing information.','Your role');", "return phIntro(a,roleName,'Ask '+pn+' for the missing information.','Your role',CCTrio.share(g,p.id));");
rep("return phIntro(a,roleName,'Act out the scene with '+pn+'.','Your role');", "return phIntro(a,roleName,'Act out the scene with '+pn+'.','Your role',CCTrio.share(g,p.id));");
rep("function phRP(d,p,role,pn,roleName){const c=S.act.c,r=c.roles[role=='A'?0:1],", "function phRP(d,p,role,pn,roleName){const c=S.act.c,r=c.roles[CCTrio.ri(role,c.roles.length)],");
rep("<div class=\"grow\"><label>Role B name</label>${bind('a.c.rB',c.rB)}</div></div>", "<div class=\"grow\"><label>Role B name</label>${bind('a.c.rB',c.rB)}</div></div>\n  <div class=\"row\"><div class=\"grow\"><label>Role C name (optional: only for groups of three)</label>${bind('a.c.rC',c.rC||'','Leave empty for two roles')}</div></div><div class=\"mu\" data-cc=\"trio-note\" style=\"margin-bottom:6px\">${CCTrio.hasC(c)?'Three roles: in a group of three every learner holds a different set of information.':'Two roles: in a group of three, the third learner shares the first role and has the same information. Add a third role to give everyone their own.'}</div>");
rep("<option value=\"B\" ${x.owner=='B'?'selected':''}>Owner B</option></select>", "<option value=\"B\" ${x.owner=='B'?'selected':''}>Owner B</option>${CCTrio.hasC(c)?`<option value=\"C\" ${x.owner=='C'?'selected':''}>Owner C</option>`:''}</select>");
rep("${c.fields.some(x=>x.owner=='A')&&c.fields.some(x=>x.owner=='B')?'Both roles hold information the other needs.':'Give each role at least one field.'}", "${CCTrio.solvable(c)?'Every role holds information the others need.':'Give each role at least one field.'}");
rep("${c.roles.map((r,i)=>`<div class=\"card\"><h2>Role ${i+1}</h2>", "<div class=\"mu\" data-cc=\"trio-note\" style=\"margin:0 4px 8px\">${c.roles.length>=3?'Three roles: in a group of three every learner plays a different role.':'Two roles: in a group of three, the third learner shares the first role. Add a third role to give everyone their own.'} <button class=\"sm\" data-a=\"rpRole\" data-k=\"${c.roles.length>=3?'del':'add'}\">${c.roles.length>=3?'Remove the third role':'+ Add a third role'}</button></div>\n  ${c.roles.map((r,i)=>`<div class=\"card\"><h2>Role ${i+1}</h2>");

rep("art=ART.goal;label='Your Goal';inner=`<div class=\"rph\">${esc(a1)}</div>${a2?`<div class=\"rps\">${esc(a2)}</div>`:''}`}", "art=ART.goal;label='Your Goal';inner=`<div class=\"rph\">${esc(a1)}</div>${a2?`<div class=\"rps\">${esc(a2)}</div>`:''}${CCTrio.share(grp(p.id),p.id)?`<div class=\"rps\" data-cc=\"share-role\"><b>${esc(CCTrio.share(grp(p.id),p.id))}</b></div>`:''}`}");

/* patch 15 (F4 role-play timer): editor setting and a phone note when the timer is enforced */
rep("<input type=\"number\" min=\"0\" max=\"60\" data-bind=\"a.c.timer\" value=\"${esc(c.timer||0)}\" style=\"max-width:120px\"></div>", "<input type=\"number\" min=\"0\" max=\"60\" data-bind=\"a.c.timer\" value=\"${esc(c.timer||0)}\" style=\"max-width:120px\">${+c.timer>0?`<label>When time runs out</label><select data-bind=\"a.c.timerMode\" data-cc=\"rp-mode\" style=\"max-width:460px\"><option value=\"advisory\" ${c.timerMode!='enforced'?'selected':''}>Advisory: show that the time is up, learners carry on</option><option value=\"enforced\" ${c.timerMode=='enforced'?'selected':''}>Enforced: the role-play ends automatically</option></select><div class=\"mu\">You can extend the time, switch mode or finish the scene yourself during the class.</div>`:''}</div>");
rep("<b data-timer=\"${m.dl}\">${fmt(m.dl-now())}</b></div>", "<b data-timer=\"${m.dl}\">${fmt(m.dl-now())}</b>${c.timerMode=='enforced'?'<span class=\"mu\" data-cc=\"rp-enforced\" style=\"margin-left:8px\">The role-play ends when this reaches 0:00.</span>':''}</div>");

const head = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n';
// the prototype is a head/body fragment; keep it as-is and append the live layer last so it can wrap renderAll
const out = head + h + '\n<link rel="stylesheet" href="brand.css">\n<script src="config.js"></script>\n<script src="images.js"></script>\n<script src="sound.js"></script>\n<script src="gamify.js"></script>\n<script src="avatar-picker.js"></script>\n<script src="stage.js"></script>\n<script src="labcontrol.js"></script>\n<script src="reliability.js"></script>\n<script src="integrity.js"></script>\n<script src="state.js"></script>\n<script src="ranking.js"></script>\n<script src="participation.js"></script>\n<script src="trios.js"></script>\n<script src="rptimer.js"></script>\n<script src="soundctl.js"></script>\n<script src="live.js"></script>\n</body></html>\n';
fs.writeFileSync(path.join(root, 'public/index.html'), out);
console.log('public/index.html written,', out.length, 'bytes');

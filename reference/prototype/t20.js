const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
await p.addScriptTag({content:require('fs').readFileSync('mbfx.js','utf8')});
const R=await p.evaluate(()=>{const out=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;out.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(typeof x=='string'?x:JSON.stringify(x))))};
try{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});
const go=(fmt,n,mut,mode)=>{const a=MBX.mk(fmt,n);a.mode=mode||'solo';pmOf(a);a.pre.inst.on=false;mut&&mut(a);startPreview(a);renderAll();return a};
const D=i=>DEV[i||0],pid=i=>S.parts[i||0].id,st=i=>mbSt(pid(i)),sc=i=>S.scores[pid(i)]||0;
// --- Match pairs: attempts, difficulty, scoring
go('mpairs',4,a=>{a.c.tries=2;a.c.diff='easy'});let s=st();
let L=s.L;ACT.mbA({v:L[0]},D());ACT.mbB({v:L[1]},D());ACT.mbA({v:L[1]},D());ACT.mbB({v:L[0]},D());ACT.mbCheck({},D());
ok('A1 wrong check: no points, easy marks the wrong cards, links released',sc()==0&&s.bad.length==2&&!Object.keys(s.links).length&&/marked/.test(s.msg),[sc(),s.msg]);
L.forEach(x=>{ACT.mbA({v:x},D());ACT.mbB({v:x},D())});ACT.mbCheck({},D());
ok('A2 second check completes; points half for cards that were wrong first (accuracy first)',s.fin&&sc()==(5+5+10+10),[sc(),s.fin]);
// limited attempts: out
go('mpairs',4,a=>{a.c.tries=1});s=st();L=s.L;ACT.mbA({v:L[0]},D());ACT.mbB({v:L[1]},D());ACT.mbCheck({},D());
ok('A3 attempts used up -> activity ends for the learner',s.out&&!s.fin,s);
const before=sc();ACT.mbA({v:L[2]},D());ACT.mbB({v:L[2]},D());ACT.mbCheck({},D());ok('A4 no actions after attempts run out',sc()==before&&s.done.length==0);
renderAll();ok('A5 out-of-attempts screen, no answers revealed',/No attempts left/.test(document.querySelectorAll('.ph')[0].innerText));
// normal / challenging wording
for(const [d,rx] of [['normal',/match.* not right/],['challenging',/Some matches are not right/]]){go('mpairs',3,a=>{a.c.diff=d});s=st();L=s.L;ACT.mbA({v:L[0]},D());ACT.mbB({v:L[1]},D());ACT.mbCheck({},D());ok('A6 difficulty '+d+' feedback',rx.test(s.msg)&&!s.bad.length,s.msg)}
// --- time bonus only after accuracy
go('mpairs',4,a=>{a.c.time=2});S.endsAt=now()+2*60000;s=st();L=s.L;L.forEach(x=>{ACT.mbA({v:x},D());ACT.mbB({v:x},D())});ACT.mbCheck({},D());
ok('T1 time bonus added when all correct with time limit',s.fin&&s.bonus>0&&sc()==40+s.bonus,[sc(),s.bonus]);
go('mpairs',4,a=>{a.c.time=2});S.endsAt=now()+2*60000;s=st();L=s.L;ACT.mbA({v:L[0]},D());ACT.mbB({v:L[1]},D());ACT.mbCheck({},D());L.forEach(x=>{ACT.mbA({v:x},D());ACT.mbB({v:x},D())});ACT.mbCheck({},D());
ok('T2 bonus never exceeds 20% of the maximum',s.bonus<=8,s.bonus);
go('mpairs',4,a=>{a.c.time=1});ok('T3 timer starts only when the activity is active (endsAt set)',S.endsAt>now());
S.endsAt=now()-5;serverTick();ok('T4 time limit ends the session for everyone',S.phase=='done'&&S.endReason=='time');
const s0=st(),p0=sc();ACT.mbA({v:s0.L[0]},D());ok('T5 no actions after the time limit',!Object.keys(s0.links).length);
// --- Sentence builder attempts + reveal
go('sbuild',1,a=>{a.c.tries=2;a.c.reveal=true;a.c.diff='easy'});s=st();let sn=mbSent(s,S.act.c);
const it=mbCurItem(s,S.act.c),ch=chunksOf(it);
const fill=idxs=>{sn.slots.forEach((x,j)=>{if(x!=null)ACT.mbS({v:j},D())});idxs.forEach(i=>ACT.mbW({v:i},D()))};
const wrong=ch.map((_,i)=>i).reverse();fill(wrong);ACT.mbSCheck({},D());
ok('B1 wrong sentence marks wrong slots (easy), stays editable, no reveal',sn.bad.length>0&&!sn.locked&&!/goes to school/.test(s.msg)&&!sn.shown);
fill(wrong);ACT.mbSCheck({},D());ok('B2 limit reached: locked and answer shown because teacher allowed it',sn.locked&&sn.shown&&s.out,[sn.locked,sn.shown,s.out]);
go('sbuild',1,a=>{a.c.tries=1;a.c.reveal=false});s=st();sn=mbSent(s,S.act.c);ch.length;const w2=chunksOf(mbCurItem(s,S.act.c)).map((_,i)=>i).reverse();w2.forEach(i=>ACT.mbW({v:i},D()));ACT.mbSCheck({},D());ok('B3 answer hidden when the setting is off',s.out&&!sn.shown);
// --- Sort: attempts
go('sortit',3,a=>{a.c.tries=2});s=st();let c=S.act.c,w=c.cats[1].items[1].id;ACT.mbI({v:w},D());ACT.mbC({v:c.cats[0].id},D());ACT.mbI({v:w},D());ACT.mbC({v:c.cats[0].id},D());ok('C1 sort: wrong placements limit ends the activity',s.out&&s.bank.includes(w));
// --- Domino/memory attempts
go('domino',4,a=>{a.c.tries=1});s=st();const dm=mbItems(S.act);ACT.mbTile({v:dm[3].id},D());ACT.mbEnd({},D());ok('C2 domino: out of attempts',s.out);
go('memory',4,a=>{a.c.tries=1});s=st();let i=0,j=s.cards.findIndex((x,k)=>k&&x.p!=s.cards[0].p);ACT.mbF({v:0},D());ACT.mbF({v:j},D());ok('C3 memory: mismatches limit',s.out);
go('memory',4,a=>{a.c.diff='challenging'});s=st();j=s.cards.findIndex((x,k)=>k&&x.p!=s.cards[0].p);ACT.mbF({v:0},D());ACT.mbF({v:j},D());ok('C4 memory challenging flip-back delay is 700ms',s.pend&&s.pend.until-now()<=700&&s.pend.until-now()>400);
go('memory',4,a=>{a.c.diff='easy'});s=st();j=s.cards.findIndex((x,k)=>k&&x.p!=s.cards[0].p);ACT.mbF({v:0},D());ACT.mbF({v:j},D());ok('C5 memory easy delay is 1800ms',s.pend.until-now()>1500);
go('memory',6,a=>{a.c.use=3});ok('C6 memory number-of-pairs setting',st().cards.length==6&&st().total==3);
// --- original content untouched by shuffling
const a0=MBX.mk('sortit',5),snap=JSON.stringify(a0.c);a0.mode='solo';pmOf(a0);a0.pre.inst.on=false;startPreview(a0);mbSt(pid());ok('O1 shuffling never changes the teacher original',JSON.stringify(a0.c)==snap);
const a1=MBX.mk('mpairs',5),sn1=JSON.stringify(a1.c);a1.mode='solo';pmOf(a1);a1.pre.inst.on=false;startPreview(a1);ok('O2 the session holds its own copy',S.act!==a1&&JSON.stringify(a1.c)==sn1);
// --- teams: shared board
go('mpairs',4,null,'group');ok('G0 preview team has 2 learners in one team',S.groups.length==1&&S.groups[0].mem.length==2,S.groups.map(g=>g.mem.length));
ok('G1 team members share one board',mbSt(pid(0))===mbSt(pid(1)));
s=st(0);L=s.L;ACT.mbA({v:L[0]},D(0));ACT.mbB({v:L[0]},D(1));ACT.mbCheck({},D(1));
ok('G2 teammates work on the same board; points go to the one who checked',s.done.length==1&&sc(1)==10&&sc(0)==0,[sc(0),sc(1)]);
L.forEach(x=>{if(!s.done.includes(x)){ACT.mbA({v:x},D(0));ACT.mbB({v:x},D(0))}});ACT.mbCheck({},D(0));
ok('G3 team completion marks both learners complete',isDone(pid(0))&&isDone(pid(1))&&S.groups[0]&&true);
ok('G4 individual ledger holds both learners (no duplicates)',new Set(S.led.map(l=>l.key)).size==S.led.length&&sc(0)+sc(1)==40);
// --- live session full run with report
const a2=MBX.mk('sortit',4);a2.mode='group';pmOf(a2);a2.pre.inst.on=false;const cfg=simCfg(a2);cfg.n=6;cfg.acc=80;startSim(cfg);let g=0;while(S.phase!='done'&&g++<600){simAuto();renderAll()}
ok('R1 sim sort-it teams runs to the end',S.phase=='done',g);ok('R2 report checks pass',S.rep.checks.every(x=>x.ok),S.rep.checks.filter(x=>!x.ok));
ok('R3 report lists progress and points for each learner',S.rep.learners.every(l=>/pts/.test(l.contrib||'')),S.rep.learners[0]);
ok('R4 report type is Match & Build',/Match & Build/.test(S.rep.type),S.rep.type);
// --- existing activities unaffected
LIB.forEach(a=>{ok('X '+a.fmt+' still valid',!isMB(a)&&actIssues(a).length==0)});
}catch(e){fails++;out.push('ERR '+e.stack)}
out.push('FAILS '+fails);return out});
console.log(R.filter(x=>!x.startsWith('PASS')).join('\n'));console.log(R.filter(x=>x.startsWith('PASS')).length,'passed','errors',errs);await b.close()})()

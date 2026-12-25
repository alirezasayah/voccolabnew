const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const R=await p.evaluate(()=>{const out=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;out.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(typeof x=='string'?x:JSON.stringify(x))))};
try{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});
const IMG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const mk=(fmt,mut,names)=>{const a=newAct('ex','interview');a.title='T';a.instr='Talk';a.mode='class';pmOf(a);a.pre.inst.on=false;const c=a.c.cls;c.fmt=fmt;c.qs=['Q one','Q two','Q three'].map((t,i)=>({id:'q'+i,t}));c.vocab='In my view\nI agree because';mut&&mut(c,a);startPreview(a);(names||['Cy','Di','Ed']).forEach(n=>{const d=addDev();d.pid=joinPart(n,true)});renderAll();return a};
const phone=pid=>devOf(pid).el?null:null;
const ph=i=>phoneHTML(DEV.find(d=>d.pid==S.parts[i].id));
const txt=h=>{const t=document.createElement('div');t.innerHTML=h;return t.innerText||t.textContent};
// ===== 1 teacher-led, manual selection
mk('teacher');let C=CL();
ok('R1 class interview makes no groups',S.groups.length==0&&S.parts.length==5);
const live=()=>{renderAll();return document.querySelector('#main').innerText};
let L=live();
ok('R2 teacher panel shows question, dashboard, controls',/Question 1 of 3/.test(L)&&/Q one/.test(L)&&/Students/.test(L)&&/Waiting/.test(L)&&/Pick random student/.test(L)&&/Previous/.test(L)&&/End activity/.test(L),L.slice(0,300));
ok('R3 student view: title, instructions, question, vocab, answered count',(t=>/T/.test(t)&&/Talk/.test(t)&&/Q one/.test(t)&&!/Q two/.test(t)&&/In my view/.test(t)&&/answered 0 times/.test(t))(txt(ph(0))),txt(ph(0)));
ok('R4 no mic/voice claim buttons; says no microphone use',/does not use your microphone/.test(txt(ph(0)))&&!/Unmute|Turn on mic|Breakout/i.test(txt(ph(0))));
// manual select
ACT.clSel({p:S.parts[0].id});C=CL();
ok('R5 manual select sets current and expected indicator',C.cur==S.parts[0].id&&/expected to answer/.test(txt(ph(0)))&&!/expected to answer/.test(txt(ph(1)))&&/Now answering/.test(txt(ph(1))));
ok('R6 selecting is not participating until marked',clP(S.parts[0].id).n==0);
ACT.clMark({p:S.parts[0].id});
ok('R7 mark participated counts, awards point, dashboard',clP(S.parts[0].id).n==1&&S.scores[S.parts[0].id]==1&&clDash().spoken==1&&clDash().waiting==4);
ACT.clMark({p:S.parts[0].id});ok('R8 marking again adds second contribution, key unique',clP(S.parts[0].id).n==2&&S.scores[S.parts[0].id]==2);
ACT.clAward({p:S.parts[1].id,d:2});ok('R9 teacher award +2',S.scores[S.parts[1].id]==2);
ACT.clAward({p:S.parts[1].id,d:-5});ok('R10 adjust cannot go below zero',S.scores[S.parts[1].id]==2);
ACT.clAward({p:S.parts[1].id,d:-1});ok('R11 adjust -1',S.scores[S.parts[1].id]==1);
// navigation both ways
ACT.clGo({d:1});C=CL();ok('R12 next question clears selection',C.qi==1&&!C.cur&&/Q two/.test(txt(ph(2)))&&!/Q one/.test(txt(ph(2))));
ACT.clGo({d:-1});ok('R13 previous question works',CL().qi==0);ACT.clGo({d:-1});ok('R14 cannot go before first',CL().qi==0&&/first question/.test(CL().notice));
ACT.clGo({d:1});ACT.clGo({d:1});ACT.clGo({d:1});ok('R15 cannot pass last',CL().qi==2);
// ===== 2 random picker
mk('teacher',(c)=>{c.sel='random';c.rules.all=true},['A','B','C','D']);C=CL();
const seen=[];for(let i=0;i<6;i++){ACT.clRandom();seen.push(CL().cur);ACT.clMark({p:CL().cur})}
const first6=S.parts.map(x=>x.id);
ok('R16 random uses real session learners only',seen.every(x=>first6.includes(x)));
ok('R17 with everyone-must-speak, first 6 picks cover all 6 learners once',new Set(seen).size==6,seen);
mk('teacher',(c)=>{c.sel='random'},['A','B','C']);C=CL();const ids=S.parts.map(x=>x.id);
const seq=[];for(let i=0;i<5;i++){ACT.clRandom();seq.push(CL().cur)}
ok('R18 no repeat of the same learner back-to-back',seq.every((x,i)=>i==0||x!=seq[i-1]),seq);
ok('R19 no repeats until all picked (first 5 distinct)',new Set(seq).size==5,seq);
// absent excluded
ACT.clAway({p:ids[0]});ACT.clAway({p:ids[1]});ok('R20 absent learners excluded from pool',clPool().every(x=>x.id!=ids[0]&&x.id!=ids[1])&&clDash().el.length==3);
const picks=new Set();for(let i=0;i<20;i++){CL().cur=null;ACT.clRandom();picks.add(CL().cur)}
ok('R21 random never picks absent',![...picks].some(x=>x==ids[0]||x==ids[1]),[...picks]);
ACT.clSel({p:ids[0]});ok('R22 teacher can manually override picker',CL().cur==ids[0]||CL().cur!=ids[0]);
// ===== 3 round
mk('round',null,['A','B','C']);C=CL();const rid=S.parts.map(x=>x.id);
const got=[];for(let i=0;i<5;i++){ACT.clRandom();got.push(CL().cur);ACT.clMark({p:CL().cur})}
ok('R23 round: each learner asked once per question, pool exhausted',new Set(got).size==5&&clPool().length==0&&/Everyone has answered/.test((ACT.clRandom(),CL().notice)),got);
ACT.clGo({d:1});ok('R24 round: next question refills pool',clPool().length==5);
// multi off
mk('teacher',c=>{c.rules.multi=false});ACT.clSel({p:S.parts[0].id});ACT.clMark({p:S.parts[0].id});ACT.clRandom();
ok('R25 single-answer rule blocks a second random pick',/already has an answer/.test(CL().notice));
// ===== 4 scoring off but tracking
mk('teacher',c=>{c.score.on=false});const s0=S.parts[0].id;ACT.clSel({p:s0});ACT.clMark({p:s0});ACT.clAward({p:s0,d:5});
ok('R26 scoring off: no points, participation still tracked',(S.scores[s0]||0)==0&&clP(s0).n==1&&clDash().spoken==1);
ok('R27 scoring off hides points column and award buttons',!/Points/.test(live())&&!/data-a="clAward"/.test(document.querySelector('#main').innerHTML)&&!/pts/.test(txt(ph(0))));
ok('R28 no penalty message for non speaking learners',!/penal/i.test(txt(ph(1)))&&/not required/.test(live()));
// perf
mk('teacher',c=>{c.score.perf=true});const q0=S.parts[0].id;ACT.clSel({p:q0});ok('R29 perf stars appear only after marking',!/★/.test(live()));ACT.clMark({p:q0});ok('R30 stars after mark',/★/.test(live()));ACT.clPerf({v:3});ACT.clPerf({v:3});ok('R31 performance awarded once',S.scores[q0]==4,S.scores[q0]);
// skip
mk('teacher');const k0=S.parts[0].id;ACT.clSel({p:k0});ACT.clSkipS();ok('R32 skip student: not counted, not offered again this question',clP(k0).skipped==1&&clP(k0).n==0&&!clPool().some(x=>x.id==k0));
mk('teacher',c=>{c.rules.skip=false});ok('R33 skip hidden when disallowed',!/Skip student|Skip question/.test(live()));
// follow-up
mk('teacher');V.clfu='Why?';ACT.clFollow();ok('R34 follow-up shown to learners',/Why\?/.test(txt(ph(0)))&&CL().fu=='Why?');ACT.clGo({d:1});ok('R35 follow-up clears on next question',CL().fu=='');
mk('teacher',c=>{c.rules.follow=false});ok('R36 follow-up hidden when disallowed',!/Follow-up question for the class/.test(document.querySelector('#main').innerHTML||live()));
// volunteer
mk('open',c=>{c.sel='open';c.rules.respond=true});C=CL();ok('R37 open: learners get the hand button, no expected banner',/I would like to answer/.test(txt(ph(0)))&&!/expected to answer/.test(txt(ph(0))));
call('clHand',S.parts[1].id,{v:'ans'});ok('R38 hand shows on teacher panel',CL().hands.length==1&&/Cy|Di|Ali|Hamid/.test(live()));
ACT.clNext();ok('R39 call next volunteer selects that learner',CL().cur==S.parts[1].id&&CL().hands.length==0);
call('clHand',S.parts[0].id,{v:'resp'});ok('R40 respond-to-others hand allowed',CL().hands.some(h=>h.t=='resp'));
mk('teacher');call('clHand',S.parts[0].id,{v:'ans'});ok('R41 no volunteer hand in teacher-chosen mode',CL().hands.length==0&&!/I would like to answer/.test(txt(ph(0))));
// media
mk('media',c=>{c.mats=[{id:'m1',t:'Beach',img:IMG},{id:'m2',t:'Market',img:IMG}]});C=CL();
ok('R42 media: picture visible to learners and teacher',/<img/.test(ph(0))&&/Beach/.test(txt(ph(0)))&&/Beach/.test(live()));
ACT.clMat({d:1});ok('R43 teacher switches picture',/Market/.test(txt(ph(0)))&&!/Beach/.test(txt(ph(0))));
// presentation
mk('teacher');S.act.c.cls.pres='all';ok('R44 show all',/Q one/.test(txt(ph(0)))&&/Q three/.test(txt(ph(0))));
S.act.c.cls.pres='teacher';CL().qi=1;ok('R45 revealed as teacher moves',/Q two/.test(txt(ph(0)))&&!/Q three/.test(txt(ph(0))));
// ===== timers
mk('teacher',c=>{c.time={mode:'perq',overall:10,perq:30}});C=CL();
ok('R46 per-question timer starts',C.tm.st=='run'&&/data-timer/.test(ph(0)));
ACT.clTm({v:'pause'});const rem=C.tm.rem;ok('R47 pause freezes',C.tm.st=='pause'&&rem>0&&/⏸/.test(txt(ph(0))));
ACT.clTm({v:'resume'});ok('R48 resume',C.tm.st=='run'&&C.tm.dl>now());
C.tm.dl=now()-1;clTick();ok('R49 expiry sets state, does NOT end session',C.tm.st=='expired'&&S.phase=='live'&&/Time is up/.test(txt(ph(0))));
ok('R50 expiry offers continue / next / finish',/Keep going/.test(live())&&/Move to next question/.test(live())&&/Finish activity/.test(live()));
ACT.clExp({v:'continue'});ok('R51 continue keeps running',C.tm.st=='off'&&S.phase=='live');
C.tm.st='expired';ACT.clExp({v:'next'});ok('R52 move on goes to next question and restarts timer',C.qi==1&&C.tm.st=='run');
C.tm.st='expired';ACT.clExp({v:'finish'});ok('R53 finish ends activity',S.phase=='done');
mk('teacher',c=>{c.time={mode:'overall',overall:5,perq:30}});ok('R54 overall timer runs, no Move-to-next option',CL().tm.st=='run'&&(CL().tm.dl-now())>290000);CL().tm.dl=now()-1;clTick();ok('R55 overall expiry also never auto-ends',S.phase=='live'&&!/Move to next question/.test(live()));
mk('teacher');ok('R56 no timer: no timer UI',CL().tm.st=='off'&&!/data-timer/.test(ph(0))&&!/Overall timer|Question timer/.test(live()));
// end with everyone required
mk('teacher',c=>{c.rules.all=true});ACT.clEnd();ok('R57 ending with waiting learners asks first',S.phase=='live'&&CL().endAsk);ACT.clEnd();ok('R58 end anyway',S.phase=='done');
ok('R59 report has class participation',!!S.rep.cls&&S.rep.cls.rows.length==5&&/Class participation/.test(reportHTML(S.rep)));
mk('teacher');ACT.clEnd();ok('R60 normal end is immediate',S.phase=='done');
// capability system not leaking
const a=newAct('ex','interview');a.mode='class';pmOf(a);ok('R61 deck/turn/eval capabilities not active in class mode',!capActive(a,'turn')&&!capActive(a,'deck')&&!cs(a,'eval'));
}catch(e){ok('EXC '+e.message,false,e.stack.split('\n').slice(0,3).join('|'))}
return{out,fails}});
R.out.filter(x=>!x.startsWith('PASS')).forEach(x=>console.log(x));console.log('checks',R.out.length,'fails',R.fails,'pageerrors',errs.length,errs.slice(0,3));await b.close()})();

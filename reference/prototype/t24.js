const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const R=await p.evaluate(async()=>{const out=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;out.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(typeof x=='string'?x:JSON.stringify(x))))};
const click=sel=>{const e=document.querySelector(sel);if(!e)throw new Error('missing '+sel);e.click();};
const txt=()=>document.querySelector('#main').innerText;
try{
LIB.forEach(a=>{preOf(a);a.pre.inst.on=true});
const ready=LIB.filter(a=>a.status=='ready');ok('C0 library has ready activities',ready.length>=3,ready.length);
ACT.nav({v:'cc'});renderAll();ok('C1 control center entry',/Plan a class session/.test(txt()));
click('[data-a=plNew]');renderAll();ok('C2 plan screen',/Plan a class session/.test(txt())&&/Sequence \(0\)/.test(txt()));
click('[data-a=plPick]');renderAll();ok('C3 picker lists library',/Activity Library/.test(txt()));
const quiz=ready.find(a=>a.fam=='ac'),itv=ready.find(a=>a.fmt=='interview'),qn=ready.find(a=>a.fmt=='questionnaire'),mb=ready.find(a=>a.fam=='mb'||isMB(a));
[quiz,itv,qn].forEach(a=>{document.querySelector('[data-a=plAdd][data-id="'+a.id+'"]').click();renderAll()});
ok('C4 three activities added',PL.items.length==3,PL.items.length);
ok('C5 estimated duration shown',/about \d+ min/.test(txt()));
// reorder: drag item 3 onto 1
PL.items[2].id;const ids0=PL.items.map(i=>i.id);
const dt=new DataTransfer();const el=document.querySelectorAll('[data-pli]');
el[2].dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
el[0].dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
el[0].dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
ok('C6 drag reorder moved item',PL.items[0].id==ids0[2]&&PL.items[1].id==ids0[0],PL.items.map(i=>i.act.title));
click('[data-a=plDown][data-i="0"]');renderAll();ok('C7 move down button',PL.items[1].id==ids0[2]);
click('[data-a=plDup][data-i="0"]');renderAll();ok('C8 duplicate',PL.items.length==4&&PL.items[1].src==PL.items[0].src);
click('[data-a=plRm][data-i="1"]');renderAll();ok('C9 remove',PL.items.length==3);
// make first item the quiz for deterministic test
const qi=PL.items.findIndex(i=>i.src==quiz.id);const it=PL.items.splice(qi,1)[0];PL.items.unshift(it);renderAll();
click('[data-a=plCreate]');renderAll();
ok('C10 code generated and lobby open',/^\d{6}$/.test(PL.code)&&PL.phase=='lobby'&&S.code==PL.code&&S.phase=='lobby');
click('[data-a=demoClass]');renderAll();ok('C11 learners in lobby with avatars',S.parts.length==4&&document.querySelectorAll('#main .av').length>=4,S.parts.length);
ok('C12 no simulated phones in production view',document.querySelector('#devwrap').hidden===true);
click('[data-a=plJoin]');ok('C13 close joining locks',S.locked===true&&!PL.joinOpen);click('[data-a=plJoin]');
click('[data-a=plStart]');renderAll();ok('C14 session started',PL.phase=='run'&&S.phase=='live');
ok('C15 instruction stage with sync slide',S.stage=='inst'&&/Slide 1/.test(txt()),txt().slice(0,200));
// pointer
const mir=document.querySelector('#main .ph[data-mode="mirror"]');ok('C16 teacher presentation canvas (large, not phone-framed)',!!mir&&mir.classList.contains('pcv')&&mir.getBoundingClientRect().width>500&&getComputedStyle(mir).borderTopWidth=='1px');
if(mir){const r=mir.getBoundingClientRect();mir.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));}
ok('C17 pointer coords stored',S.ptr&&Math.abs(S.ptr.x-.5)<.05&&S.ptr.vis,S.ptr);
// phones for dev
ACT.plDev();DEV.length||addDev();const d=DEV[0];d.pid=S.parts[0].id;renderAll();
const phh=document.querySelector('#phones .ph');ok('C18 simulator shows only when toggled',!document.querySelector('#devwrap').hidden&&/DEVELOPER SIMULATOR/.test(txt()));
ok('C19 learner phone has pointer element',!!(phh&&phh.querySelector('.tptr')));
const sh=phh&&phh.querySelector('.tptr');ok('C20 pointer visible on learner screen',sh&&sh.classList.contains('show'),sh&&sh.className);
ACT.plDev();renderAll();
click('[data-a=moveOn]');renderAll();if(S.stage=='model'){ACT.moveOn();}renderAll();
ok('C21 activity stage',S.stage=='active',S.stage);
// icons do not change selection; back to class panel
ACT.plBackPanel();renderAll();click('[data-a=plAvAct][data-k=plus][data-id="'+S.parts[1].id+'"]');ok('C50a avatar icon does not select learner',PLD.sel==null);ACT.plAdjNo();
ok('C50b default sidebar when nothing selected',/Class actions/.test(txt())&&!/Positive feedback/i.test(document.body.innerText));
ok('C50c no duplicate quick-feedback block in class panel',!/Quick feedback/i.test(document.body.innerText));
// learner screen preview
{const p1=S.parts[1];click('[data-a=plAvAct][data-k=view][data-id="'+p1.id+'"]');renderAll();const pv=document.querySelector('.ph.pv');
 ok('C51a phone icon opens compact read-only preview in sidebar',!!pv&&PLD.rmode=='view'&&getComputedStyle(pv).pointerEvents=='none'&&!document.querySelector('#devwrap:not([hidden])'),!!pv);
 ok('C51b preview shows the learner-facing question screen',/(She|___|question|Question|Answer|Submitted|Waiting)/i.test(pv?pv.innerText:''),pv&&pv.innerText.slice(0,120));
 const before=JSON.stringify(S.subs);const w=ACT.plSel;
 const other=S.parts[2];click('[data-a=plAvAct][data-k=view][data-id="'+other.id+'"]');renderAll();ok('C51c switch to another learner without closing Control Center',PLD.sel==other.id&&/Control Center|Live Class/.test(txt()+document.body.innerText));
 ok('C51d preview did not alter session data',JSON.stringify(S.subs)==before);
 ACT.plBackPanel();renderAll();ok('C51e preview closes',!document.querySelector('.ph.pv'));}
// real submission feeds the answer distribution
{const q=S.act.c.qs[S.qi],opts=q.type=='mc'?q.correct[0]:null;S.parts.slice(0,3).forEach((p,i)=>acSubmit(p.id,q.type=='mc'?(i<2?q.correct[0]:(q.correct[0]+1)%q.opts.length):q.type=='tf'?q.correct:q.correct));
 click('[data-a=plTab][data-v=class]');renderAll();ok('C50 answer distribution shows real counts',/learners? \(\d+%\)/.test(txt())&&/Correct answer/.test(txt()),txt().slice(0,400));}
// tabs
click('[data-a=plTab][data-v=class]');renderAll();ok('C22 class view avatars',document.querySelectorAll('.avc').length==4);
const pid=S.parts[0].id;
click('[data-a=plSel][data-id="'+pid+'"]');renderAll();ok('C23 learner panel opens rm='+PLD.rmode+' pop='+!!document.querySelector('.pop')+' '+PLD.sel+' '+S.stage+' '+V.v+' '+document.body.innerText.slice(-300).replace(/\n/g,'/'),/Great job/i.test(document.body.innerText)&&/Positive feedback/i.test(document.body.innerText)&&!document.querySelector('.pop')&&PLD.rmode=='fb');
const before=plTotal(pid);
click('[data-a=plFb][data-kind=praise][data-to="'+pid+'"]');renderAll();
ok('C24 praise recorded, points unchanged',PL.msgs.length==1&&plTotal(pid)==before);
d.pid=pid;const ph2=learnerHTML(d);ok('C25 learner receives praise on phone',/Teacher/.test(ph2)&&/Great job|Well done|Great idea|Excellent|Keep it up|Outstanding/.test(ph2));
click('[data-a=plFb][data-kind=fix][data-to="'+pid+'"]');ok('C26 corrective feedback recorded',PL.msgs.some(m=>m.kind=='fix'));
click('[data-a=plAvAct][data-k=msg][data-id="'+pid+'"]');renderAll();ok('C27a message icon opens message panel in sidebar',PLD.rmode=='msg'&&/Private message/i.test(document.body.innerText)&&!/Positive feedback/i.test(document.body.innerText));PLD.fb='Please look at question 2';click('[data-a=plFb][data-kind=msg][data-to="'+pid+'"]');ok('C27 private custom message',PL.msgs.some(m=>m.text=='Please look at question 2'&&m.to==pid));
PLD.pts='5';click('[data-a=plAvAct][data-k=plus][data-id="'+pid+'"]');renderAll();ok('C28a plus opens compact inline control, no modal',!!document.querySelector('.adj')&&!document.querySelector('.pop')&&PLD.sel==pid);click('[data-a=plAdjOk]');ok('C28 award points explicit',plTotal(pid)==before+5,plTotal(pid));
PLD.pts='50';click('[data-a=plAvAct][data-k=minus][data-id="'+pid+'"]');renderAll();click('[data-a=plAdjOk]');ok('C29 remove points never negative',plTotal(pid)==0,plTotal(pid));
click('[data-a=plAvAct][data-k=att][data-id="'+pid+'"]');ok('C30 attention mark in status',plStatus(S.parts[0])[0]=='Needs attention');ACT.plAtt({id:pid});
// submissions: answer as learner 1 and 2
const a=S.act,q0=a.c.qs[0];
if(S.act.set.mode!='free'){}
S.parts.slice(0,2).forEach((p,i)=>{try{ACT.submit?0:0}catch(e){}});
click('[data-a=plTab][data-v=subs]');renderAll();ok('C31 submissions tab shows question table',/Question 1/.test(txt()));
click('[data-a=plTab][data-v=feed]');renderAll();ok('C32 event feed lists feedback and starts',/Praise to/.test(txt())&&/Started/.test(txt()));
PLD.ev.learner=pid;renderAll();ok('C33 feed filter by learner',!/Started “/.test(txt()));PLD.ev.learner='';
click('[data-a=plTab][data-v=set]');renderAll();
// timer controls
ACT.plBackPanel();renderAll();
ok('C34 timer controls present when countdown running',!!(S.endsAt||S.qDl)==!!document.querySelector('[data-a=plTime]'));
if(document.querySelector('[data-a=plTime]')){const e0=S.endsAt||S.qDl;click('[data-a=plTime][data-d="60"]');ok('C35 add one minute',(S.endsAt||S.qDl)-e0===60000)}
ACT.plPause();ok('C36 pause',S.paused&&PL.paused);ACT.plPause();ok('C37 resume',!S.paused);
// add during class, delete active asks confirm
PLD.picker=false;click('[data-a=plPick]');renderAll();document.querySelector('[data-a=plAdd]').click();renderAll();ok('C38 add activity during class',PL.items.length==4);
const last=PL.items.length-1;ACT.plUp({i:last});renderAll();ok('C39 pending reordered live and current unchanged',plItem().id==it.id&&PL.items[0].status=='active');
ACT.plAsk({k:'rm',i:0});renderAll();ok('C40 deleting running activity needs confirmation',/Confirm/.test(txt())&&PL.items.length==4);ACT.plNo();
const resN=RES.length;
ACT.plAsk({k:'skip',i:0});ACT.plYes();renderAll();
ok('C41 skip keeps data and marks skipped',PL.items[0].status=='skipped'&&S.phase=='done'&&RES.length==resN+1,[PL.items[0].status,RES.length-resN]);
ok('C42 next-activity prompt',/Next activity/.test(txt()));
click('[data-a=plNext]');renderAll();ok('C43 next activity runs with same learners',S.phase=='live'&&S.parts.length==3+1&&PL.items.find(i=>i.status=='active'),S.parts.length);
ok('C44 same code and avatars persist',S.code==PL.code&&S.parts[0].id==pid);
ACT.plRmLearner({id:S.parts[3].id});renderAll();ok('C45 remove learner',S.parts.length==3&&PL.ev.some(e=>e.type=='removed'));
// jump
const pend=PL.items.findIndex(i=>i.status=='pending');
ACT.plAsk({k:'jump',i:pend});ACT.plYes();renderAll();ok('C46 jump ends current & starts chosen',PL.items[pend].status=='active');
ACT.plAskEnd();ACT.plYes();renderAll();
ok('C47 end session opens summary and keeps results',PL.phase=='summary'&&/Session summary/.test(txt())&&RES.length>=resN+2,[PL.phase,RES.length]);
ok('C48 summary counts',/skipped/.test(txt())&&/participants/.test(txt()));
ok('C49 library intact',LIB.length>=ready.length);
}catch(e){ok('EXC',false,String(e&&e.stack||e))}
return{out,fails}});
console.log(R.out.join('\n'));console.log('FAILS',R.fails,'pageerrors',errs.length,errs.slice(0,3));await b.close()})();

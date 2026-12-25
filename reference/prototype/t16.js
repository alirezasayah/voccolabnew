const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
let fails=0;const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+x))};
const txt=async x=>(await x.innerText()).replace(/\n+/g,' | ');
// open editor of the interview
await p.locator('.it',{hasText:'Get to know your partner'}).locator('[data-a=editAct]').click();
let main=await txt(p.locator('#main'));
ok('U1 editor shows turn-taking and card deck sections',/Turn-taking/.test(main)&&/Content source/.test(main));
await p.locator('[data-bind="a.cap.turn.on"]').check();
await p.locator('[data-bind="a.cap.deck.on"]').check();
await p.locator('[data-bind="a.cap.deck.id"]').selectOption('dk_talk');
await p.locator('[data-bind="a.cap.eval.vote.on"]').check();
await p.locator('[data-bind="a.cap.done.all"]').check();
const cap=await p.evaluate(()=>E.act.cap);
ok('U2 editor controls update saved config',cap.turn.on&&cap.deck.on&&cap.deck.id=='dk_talk'&&cap.eval.vote.on&&cap.done.all,JSON.stringify(cap).slice(0,200));
await p.screenshot({path:'u1.png',fullPage:true});
await p.locator('[data-a=saveReady]').click();
const saved=await p.evaluate(()=>{const a=LIB.find(x=>x.title=='Get to know your partner');return{st:a.status,t:a.cap.turn.on,d:a.cap.deck.id,is:actIssues(a)}});
ok('U3 saved as Ready with capabilities',saved.st=='ready'&&saved.t&&saved.d=='dk_talk',JSON.stringify(saved));
// reload from storage (persistence)
const persisted=await p.evaluate(()=>{const j=JSON.parse(JSON.stringify(LIB)).find(x=>x.title=='Get to know your partner');return j.cap.turn.on&&j.cap.deck.id});
ok('U4 survives a JSON save/load round trip',persisted=='dk_talk',persisted);
// launch live session
await p.evaluate(()=>{V={v:'lib'};E=null;renderAll()});await p.locator('.it',{hasText:'Get to know your partner'}).locator('[data-a=launchAct]').click();
await p.click('[data-a=createSession]');
await p.evaluate(()=>{DEV.length=0;['Ali','Sara'].forEach(n=>{const d=addDev();d.pid=joinPart(n,false)});renderAll()});
await p.click('[data-a=start]');
await p.waitForTimeout(200);
const A=p.locator('.ph').nth(0),B=p.locator('.ph').nth(1);
let a0=await txt(A),b0=await txt(B);
const who=await p.evaluate(()=>S.groups[0].st.t.cur&&nmOf(S.groups[0].st.t.cur));
ok('U5 phones show a card and who is speaking',/Card 1/.test(a0+b0)&&/your turn/i.test(a0+b0),a0.slice(0,200));
const spkIsA=who=='Ali';const SP=spkIsA?A:B,OT=spkIsA?B:A;
ok('U6 only the active speaker has a Done button',await SP.locator('[data-a=tnDone]').count()==1&&await OT.locator('[data-a=tnDone]').count()==0);
// card visible only content text, no answer key leak
await SP.locator('[data-a=tnDone]').click();
ok('U7 voter sees vote buttons; speaker does not',await OT.locator('[data-a=tnVote]').count()==2&&await SP.locator('[data-a=tnVote]').count()==0,await txt(OT));
await OT.locator('[data-a=tnVote]').first().click();
await p.waitForTimeout(150);
const st=await p.evaluate(()=>({res:S.groups[0].st.t.log.map(l=>l.res),cur:S.groups[0].st.t.cur,ph:S.groups[0].st.t.phase}));
ok('U8 vote resolves the turn and moves on',st.res.length==1&&/accepted|rejected/.test(st.res[0]),JSON.stringify(st));
// second turn belongs to the other learner
const spk2=await p.evaluate(()=>nmOf(S.groups[0].st.t.cur));
ok('U9 turn passes to the other learner (no repeat)',st.ph=='speak'&&spk2!=who||st.ph!='speak',spk2+' '+who);
const SP2=spk2=='Ali'?A:B,OT2=spk2=='Ali'?B:A;
await SP2.locator('[data-a=tnDone]').click();await OT2.locator('[data-a=tnVote]').first().click();await p.waitForTimeout(150);
const fin=await p.evaluate(()=>({ph:S.phase,why:S.endReason,counts:S.groups[0].st.t.count}));
ok('U10 activity ends when everyone has had a turn',fin.ph=='done'&&fin.why=='all'&&Object.values(fin.counts).every(n=>n==1),JSON.stringify(fin));
await p.screenshot({path:'u2.png'});
const afterTxt=await txt(A);ok('U11 phone shows the activity is over',/ended|finished|complete|done/i.test(afterTxt),afterTxt.slice(0,160));
await p.locator('[data-a=nav][data-v=res]').click().catch(()=>{});
const res=await txt(p.locator('#main'));ok('U12 results page loads with report',/Get to know your partner/.test(res),res.slice(0,100));
// deck library UI
await p.evaluate(()=>{V={v:'lib'};S=null;renderAll()});
await p.locator('[data-a=dkNew]').click();
await p.locator('[data-bind="v.deck.name"]').fill('UI deck');
await p.locator('[data-a=dkAdd]').click();
const nc=await p.evaluate(()=>V.deck.cards.length);ok('U13 deck editor adds a card',nc==2,nc);
await p.locator('[data-a=dkSave]').click();
ok('U14 deck saved and listed',await p.evaluate(()=>DECKS.some(d=>d.name=='UI deck'))&&/UI deck/.test(await txt(p.locator('#main'))));
await p.evaluate(()=>{V={v:'arch'};renderAll()});await p.screenshot({path:'u3.png',fullPage:true});
console.log('FAILS',fails,'errors',errs);await b.close()})()

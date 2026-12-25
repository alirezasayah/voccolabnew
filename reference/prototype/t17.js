const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
let fails=0;const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+x))};
await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});const a=clone(LIB.find(x=>x.fam=='ac'));a.set.mode='timed';a.set.lb=true;a.c.qs[0].expl='Because of the grammar rule.';const c=simCfg(a);c.n=3;c.acc=100;startSim(c);S.auto=false;renderAll();while(S.stage!='active')simAuto();renderAll()});
const info=await p.evaluate(()=>{const q=S.act.c.qs[0];return{type:q.type,key:keyTx(q),pts:q.pts,ids:S.parts.map(x=>x.id)}});
console.log('Q',JSON.stringify(info));
// A correct, B incorrect, C none
await p.evaluate(()=>{const q=S.act.c.qs[0],[a,b,c]=S.parts.map(x=>x.id);devOf(a).draft={q:q.id,ans:goodAns(q)};ACT.submit({},devOf(a));devOf(b).draft={q:q.id,ans:badAns(q)};ACT.submit({},devOf(b));closeQ();renderAll()});
const before=await p.evaluate(()=>({q:document.querySelectorAll('.ph')[1].querySelector('.wc').innerText,subs:JSON.stringify(S.subs),sc:JSON.stringify(S.scores)}));
await p.evaluate(()=>{S.qState='revealed';renderAll()});
const T=await p.evaluate(()=>[...document.querySelectorAll('.ph')].map(e=>({fb:(e.querySelector('.fbc')||{}).innerText,q:e.querySelector('.wc').innerText,cls:(e.querySelector('.fbc')||{}).className,h:(e.querySelector('.fbc')||{}).offsetHeight,all:e.innerText})));
const clean=x=>(x||'').replace(/\n+/g,' | ');
T.forEach((t,i)=>console.log('P'+i,clean(t.fb),'h='+t.h));
ok('S1 correct: status Correct, +pts, no answer key repeated',/^Correct/.test(T[0].fb)&&/\+\d+ pts/.test(T[0].fb)&&!/Correct answer/.test(T[0].fb)&&/Because of/.test(T[0].fb));
ok('S2 incorrect: status Incorrect, points, correct answer and explanation',/^Incorrect/.test(T[1].fb)&&/\+0 pts/.test(T[1].fb)&&T[1].fb.includes('Correct answer')&&T[1].fb.includes(info.key)&&/Because of/.test(T[1].fb),T[1].fb);
ok('S3 no answer: Not answered, +0, correct answer, no "answered"-implying text',/^Not answered/.test(T[2].fb)&&/\+0 pts/.test(T[2].fb)&&T[2].fb.includes(info.key)&&!/You answered|No answer submitted/i.test(T[2].all),T[2].all);
ok('S4 "You answered" never appears on any phone',T.every(t=>!/You answered/i.test(t.all)));
ok('S5 question card unchanged by reveal except marking (selected answer still shown)',T[1].q.length>0&&T[1].q.includes(before.q.split('\n')[1]||''));
ok('S6 stored answers and scores unchanged by reveal',await p.evaluate(b=>JSON.stringify(S.subs)==b.subs&&JSON.stringify(S.scores)==b.sc,before));
ok('S7 three labelled scores: this question, session total, rank',T.every(t=>/This question/.test(t.fb)&&/Session total/.test(t.fb)&&/Rank #\d/.test(t.fb)));
ok('S8 card is compact (<=190px)',T.every(t=>t.h<=190),T.map(t=>t.h));
ok('S9 header pill labelled Total',T.every(t=>/Total \d+ pts/.test(t.all)));
await p.screenshot({path:'f1.png'});
await p.evaluate(()=>{window.scrollTo(0,0)});
// next question still works, no errors
await p.evaluate(()=>{nextQ();renderAll()});
ok('S10 navigation still works',await p.evaluate(()=>S.qi==1&&S.qState=='open'));
console.log('FAILS',fails,'errors',errs);await b.close()})()

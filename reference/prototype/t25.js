const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:950}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const R=await p.evaluate(()=>{const out=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;out.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(typeof x=='string'?x:JSON.stringify(x))))};
const txt=()=>document.querySelector('#main').innerText;
try{
LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});
const bds=LIB.filter(a=>a.fmt=='board'&&a.status=='ready');ok('B0 board activities exist',bds.length>=1,bds.length);
const bact=bds[0],quiz=LIB.find(a=>a.fam=='ac'&&a.status=='ready');
ACT.plNew();ACT.plAdd({id:quiz.id});ACT.plAdd({id:bact.id});ACT.plCreate();ACT.demoClass();ACT.plStart();renderAll();
ok('B1 quiz first uses Class view default',PLD.tab=='class'&&!document.querySelector('[data-a=plTab][data-v=board]'));
ACT.plAsk({k:'skip',i:0});ACT.plYes();ACT.plNext();renderAll();if(S.stage!='active'){ACT.moveOn();if(S.stage!='active')ACT.moveOn()}renderAll();
ok('B2 board activity active',S.act.fmt=='board'&&S.stage=='active',[S.act.fmt,S.stage]);
ok('B3 teacher gets dedicated Board tab, default',PLD.tab=='board'&&!!document.querySelector('[data-a=plTab][data-v=board]'));
ok('B4 central workspace shows the real shared board',!!document.querySelector('#main [data-tb]')&&!!document.querySelector('#main .bwrap'));
ok('B5 timer/classroom controls still in right sidebar',/Activity controls|Timer/.test(document.querySelector('.cmdp').innerText));
const bd=S.bd,n0=bd.items.length,l1=S.parts[0];
// teacher adds
const tdr=TD;tdr.draft.bidea='Teacher idea one';if(bd.type=='mind'){bc(null).bs.sel=bd.items[0].id}ACT.bsend({});renderAll();
const ti=bd.items.find(i=>i.t=='Teacher idea one');ok('B6 teacher adds an idea to the shared board',!!ti&&ti.by=='T'&&bd.items===S.bd.items,TD.err);
const dev=plPvDev(l1.id);dev.draft.bidea='';
ok('B7 learner view shows the teacher idea (same data)',learnerHTML(dev).includes('Teacher idea one'));
// learner adds
dev.draft.bidea='Learner idea Sara';if(bd.type=='mind'){bc(dev).bs.sel=bd.items[0].id}ACT.bsend({},dev);
const li=bd.items.find(i=>i.t=='Learner idea Sara');ok('B8 learner adds an idea',!!li&&li.by==l1.id,dev.err);
renderAll();
ok('B9 teacher sees learner idea immediately in central board',txt().includes('Learner idea Sara'));
ok('B10 author shown',txt().includes('Teacher')&&(txt().includes(l1.name)),txt().slice(0,300));
// teacher edits / removes learner item
const ed=bdDo(bc(null),{k:'edit',id:li.id,t:'Edited by teacher'});ok('B11 teacher can edit learner item',ed===true&&li.t=='Edited by teacher',ed);
const dl=bdDo(bc(null),{k:'del',id:li.id});ok('B12 teacher can remove learner item',dl===true&&!bd.items.find(i=>i.id==li.id),dl);
ok('B13 learner view reflects removal',!learnerHTML(dev).includes('Edited by teacher'));
// switching tabs keeps board state
ACT.plTab({v:'class'});renderAll();ACT.plTab({v:'board'});renderAll();ok('B14 board state survives tab switch',bd.items.some(i=>i.t=='Teacher idea one')&&txt().includes('Teacher idea one'));
// feedback panel with board selected
ACT.plSel({id:l1.id});renderAll();ok('B15 board stays in centre while learner feedback shows in sidebar',!!document.querySelector('#main .bwrap')&&/Positive feedback/i.test(document.querySelector('.cmdp').innerText));
// learner preview shows board
ACT.plAvAct({k:'view',id:l1.id});renderAll();const pv=document.querySelector('.ph.pv');ok('B16 learner preview shows the interactive board',!!pv&&pv.innerText.includes('Teacher idea one'),pv&&pv.innerText.slice(0,150));
}catch(e){ok('EXC',false,String(e&&e.stack||e))}
return{out,fails}});
console.log(R.out.join('\n'));console.log('FAILS',R.fails,'pageerrors',errs.length,errs.slice(0,3));await b.close()})();

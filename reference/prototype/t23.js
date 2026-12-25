const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
let fails=0;const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(x)))};
// simulation to end for each class format
const S1=await p.evaluate(()=>{const o={};['teacher','round','media','open'].forEach(f=>{const a=newAct('ex','interview');a.title='S';a.instr='i';a.mode='class';pmOf(a);a.pre.inst.on=false;const c=a.c.cls;c.fmt=f;Object.assign(c,{sel:f=='open'?'open':f=='round'?'random':'teacher'});c.rules.all=true;c.qs=[{id:'a',t:'Q1'},{id:'b',t:'Q2'}];if(f=='media')c.mats=[{id:'m',t:'x',img:'data:image/png;base64,AAAA'}];
 const cfg=simCfg(a);cfg.n=5;if(!startSim(cfg)){o[f]='invalid '+cfg.err;return}S.auto=false;
 for(let i=0;i<8&&S.phase!='done';i++){simAuto();renderAll()}
 if(S.phase=='live'){S.parts.forEach(p=>botOne(p.id,'good'));for(let i=0;i<300&&S.phase!='done';i++){simAuto()}}
 o[f]={phase:S.phase,rep:!!(S.rep&&S.rep.cls),done:S.rep&&S.rep.completion.pct,errs:SIMERR.length}});return o});
console.log(JSON.stringify(S1));
Object.entries(S1).forEach(([f,r])=>ok('SIM '+f+' runs to the end with report',r&&r.phase=='done'&&r.rep&&r.done==100,r));
// real UI clicks: preview, teacher panel, phone
await p.evaluate(()=>{const a=newAct('ex','interview');a.title='UI run';a.instr='Talk now';a.mode='class';pmOf(a);a.pre.inst.on=false;a.c.cls.qs=[{id:'a',t:'Alpha?'},{id:'b',t:'Beta?'}];a.c.cls.sel='teacher';a.c.cls.vocab='in my view';startPreview(a);renderAll()});
await p.waitForTimeout(300);
const M=async()=>(await p.locator('#main').innerText()).replace(/\n+/g,' | ');
let m=await M();ok('UI1 teacher panel visible',/Alpha\?/.test(m)&&/Participation/.test(m)&&/Waiting/.test(m),m.slice(0,200));
await p.locator('#main [data-a=clRandom]').click();
const ph=async()=>(await p.locator('#phones').innerText()).replace(/\n+/g,' | ');
ok('UI2 random pick shows expected banner on exactly one phone',(await p.locator('#phones .clx').count())==1);
await p.locator('#main [data-a=clMark]').first().click();
m=await M();ok('UI3 mark participated updates dashboard',/Participated\s*\|?\s*1|1 \| Participated/.test(m)||await p.evaluate(()=>clDash().spoken)==1);
await p.locator('#main [data-a=clGo][data-d="1"]:not([data-skip])').click();
ok('UI4 next question on phones',/Beta\?/.test(await ph())&&!/Alpha\?/.test(await ph()));
await p.locator('#main [data-a=clGo][data-d="-1"]').click();
ok('UI5 previous question on phones',/Alpha\?/.test(await ph()));
await p.locator('#main [data-a=clEnd]').click();
{const mm=await M();ok('UI6 ended with report',/Session finished/.test(mm)&&/Class participation/.test(mm),mm.slice(0,300))}
console.log('pageerrors',errs.length,errs.slice(0,3));console.log(fails?'FAILS '+fails:'ALL PASS');await b.close()})();

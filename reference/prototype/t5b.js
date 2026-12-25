const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const T=async x=>(await x.innerText()).replace(/\n+/g,' | ');
const ev=f=>p.evaluate(f);
// enable modeling on the first AC activity, then preview
const id=await ev(()=>{const a=LIB.find(x=>x.fam=='ac');preOf(a);a.pre.model.on=true;a.pre.inst.on=true;saveLib();return a.id});
await ev(`startPreview(clone(LIB.find(x=>x.id=='${id}')))`);await ev(()=>renderAll());
const ph=n=>p.locator('.ph[data-dev]').nth(n);
console.log('stage',await ev(()=>S.stage),'| A:',(await T(ph(0))).slice(0,160));
console.log('teacher:',(await T(p.locator('#main'))).slice(0,200));
// instruction: teacher next
await p.locator('[data-a=instNext]').click();
console.log('slide',await ev(()=>S.islide),'| B:',(await T(ph(1))).slice(0,120));
// advance to modeling
for(let i=0;i<4&&await ev(()=>S.stage=='inst');i++)await p.locator('[data-a=instNext]').click();
console.log('stage',await ev(()=>S.stage));
await p.screenshot({path:'m1.png'});
// teacher drives demo: pointer move + click an option
const td=p.locator('.ph[data-mode=tdemo]');
const opt=td.locator('[data-a=pick]').first().or(td.locator('.opt').first());
const bb=await opt.first().boundingBox();
await p.mouse.move(bb.x+20,bb.y+10);await p.waitForTimeout(150);
const ph2=n=>p.locator('.ph[data-mode=mirror]').nth(n);const mir=ph2(0).locator('.tptr');
console.log('ptr class',await mir.getAttribute('class'),await mir.getAttribute('style'));
await opt.first().click();await p.waitForTimeout(100);
console.log('pulse class',await mir.getAttribute('class'));
await p.waitForTimeout(400);
console.log('mirror A selected:',await ph2(0).locator('.sel,.on,[aria-pressed=true]').count(),'draft',await ev(()=>JSON.stringify(DEMO.draft)));
await p.screenshot({path:'m2.png'});
await td.locator('[data-a=submit]').click();await p.waitForTimeout(400);
console.log('teacher demo after submit:',(await T(td)).slice(0,200));
console.log('mirror B same:',(await T(ph2(1))).slice(0,200));
await td.locator('[data-a=fnext]').click().catch(e=>console.log('no fnext'));await p.waitForTimeout(400);
console.log('demo qi',await ev(()=>S.M.prog.dm0.qi),'real scores',await ev(()=>JSON.stringify(S.scores)),'real subs',await ev(()=>JSON.stringify(S.subs)));
// toggle pointer off
await p.locator('[data-a=togPtr]').click();await p.mouse.move(bb.x+30,bb.y+30);await p.waitForTimeout(150);
console.log('ptr elements on learner when Off:',await ph2(0).locator('.tptr').count());
await ev(()=>{window.__e=[];document.addEventListener('pointermove',e=>__e.push('mv '+e.target.className),true)});await p.locator('[data-a=togPtr]').click();await p.mouse.move(bb.x+35,bb.y+12);await p.waitForTimeout(150);console.log(await ev(()=>JSON.stringify(__e)),'ptr back On:',await mir.getAttribute('class'),await ev(()=>JSON.stringify(S.ptr)),await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e?e.tagName+'.'+e.className+' tdemo:'+!!e.closest('.ph[data-mode=tdemo]'):'none'},[bb.x+35,bb.y+12]));
// idle hide
await p.mouse.move(bb.x+40,bb.y+20);await p.waitForTimeout(3700);
console.log('ptr idle class',await mir.getAttribute('class'));
// start activity
await p.locator('[data-a=moveOn]').click();
console.log('stage',await ev(()=>S.stage),'scores',await ev(()=>JSON.stringify(S.scores)),'qState',await ev(()=>S.qState));
console.log('A:',(await T(ph(0))).slice(0,260));
// timer warnings
await ev(()=>{S.qDl=now()+9000;renderAll()});await p.waitForTimeout(600);
console.log('timer cls @9s',await ph(0).locator('[data-timer]').first().getAttribute('class'));
await ev(()=>{S.qDl=now()+4000;renderAll()});await p.waitForTimeout(600);
console.log('timer cls @4s',await ph(0).locator('[data-timer]').first().getAttribute('class'));
// instructions pill/sheet doesn't reset
const before=await ev(()=>S.qDl);
await ph(0).locator('[data-a=openInst]').click();
console.log('sheet',await ph(0).locator('.sheet').count());
await ph(0).locator('[data-a=closeInst]').click();
console.log('sheet closed',await ph(0).locator('.sheet').count(),'timer kept',before==await ev(()=>S.qDl),'qi',await ev(()=>S.qi));
console.log('qinst:',await ph(0).locator('.qinst').innerText());
console.log('comp:',await ph(0).locator('.comp').count()?await T(ph(0).locator('.comp')):'none (mode '+await ev(()=>S.act.set.mode)+')');
await p.screenshot({path:'m3.png'});
console.log('errors',errs);await b.close()})()

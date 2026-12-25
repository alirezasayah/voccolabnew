const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const T=async x=>(await x.innerText()).replace(/\n+/g,' | ');const ev=f=>p.evaluate(f);
const real=n=>p.locator('.ph[data-dev]:not([data-dev=demo])').nth(n);
console.log('LIB',await ev(()=>LIB.map(a=>a.fam+'/'+a.fmt+'/'+a.title).join('; ')));
// ---- learner-controlled instructions + modeling on AC
await ev(()=>{const a=LIB.find(x=>x.fam=='ac');preOf(a);a.pre.inst.ctl='learner';a.pre.model.on=true;a.pre.model.ctl='learner';window.__id=a.id;startPreview(clone(a))});await ev(()=>renderAll());
console.log('L-inst A:',(await T(real(0))).slice(0,100));
while(await real(0).locator('[data-a=iNext]').count())await real(0).locator('[data-a=iNext]').click();await real(0).locator('[data-a=iReady]').click();
console.log('A after ready:',(await T(real(0))).slice(0,80),'| B still:',(await T(real(1))).slice(0,60));
console.log('teacher monitor:',(await T(p.locator('#main'))).replace(/.*Instructions: /,'').slice(0,160));
await p.locator('[data-a=moveOn]').click();console.log('stage',await ev(()=>S.stage));
console.log('L-model A:',(await T(real(0))).slice(0,120));
const A=real(0);await A.locator('[data-a=pick]').first().click().catch(async()=>{await A.locator('.opt').first().click()});
await A.locator('[data-a=submit]').click();
console.log('A demo fb:',(await T(A)).slice(0,160),'| B untouched:',(await T(real(1))).slice(0,100));
console.log('monitor:',(await T(p.locator('#main'))).replace(/.*go at their own pace/,'').slice(0,120));
console.log('scores',await ev(()=>JSON.stringify(S.scores)),'subs',await ev(()=>JSON.stringify(S.subs)));
await p.locator('[data-a=moveOn]').click();console.log('stage',await ev(()=>S.stage));
// ---- competition modes
for(const mode of ['first3','speed','timed','free']){
 await ev(`(()=>{const a=clone(LIB.find(x=>x.id==__id));a.pre.inst.on=false;a.pre.model.on=false;a.set.mode='${mode}';a.set.timer=20;startPreview(a)})()`);await ev(()=>renderAll());
 await real(0).locator('.opt').nth(1).click();await real(0).locator('[data-a=submit]').click();
 console.log(mode,'A comp:',await real(0).locator('.comp').count()?await T(real(0).locator('.comp')):'(none)','| B comp:',await real(1).locator('.comp').count()?await T(real(1).locator('.comp')):'(none)');
}
// ---- EX formats modeling
for(const f of ['infogap','interview','questionnaire','roleplay','fsw']){
 const ok=await ev(`(()=>{let a=LIB.find(x=>x.fam=='ex'&&x.fmt=='${f}');if(!a)return false;a=clone(a);preOf(a);a.pre.inst.on=false;a.pre.model.on=true;a.pre.model.ctl='teacher';startPreview(a);return true})()`);
 if(!ok){console.log(f,'no seed');continue}
 await ev(()=>renderAll());
 const m=await T(p.locator('.ph[data-mode=tdemo]'));const mi=await T(p.locator('.ph[data-mode=mirror]').first());
 console.log(f,'stage',await ev(()=>S.stage),'| teacher demo:',m.slice(0,150),'| same on mirror:',m===mi||mi.slice(0,60));
 // click the first actionable thing in demo
 const btn=p.locator('.ph[data-mode=tdemo] [data-a]').first();if(await btn.count()){await btn.click();await p.waitForTimeout(350)}
 console.log('  after click mirror:',(await T(p.locator('.ph[data-mode=mirror]').first())).slice(0,150));
 console.log('  real groups/subs untouched:',await ev(()=>JSON.stringify(S.groups).length<400&&!S.reqs.length));
}
console.log('errors',errs);await p.screenshot({path:'m4.png'});await b.close()})()

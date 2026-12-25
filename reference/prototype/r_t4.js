const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
await p.locator('.it',{hasText:'At the café'}).locator('[data-a=tryAct]').click();
const A=p.locator('.ph').nth(0),B=p.locator('.ph').nth(1);
const txt=async x=>(await x.innerText()).replace(/\n+/g,' | ');
console.log('A1',await txt(A));
await p.screenshot({path:'r1.png'});
await A.locator('[data-a=rpNext]').click();await B.locator('[data-a=rpNext]').click();
await A.locator('[data-a=rpNext]').click();await B.locator('[data-a=rpNext]').click();
await p.screenshot({path:'r3.png'});
console.log('A3',await txt(A));console.log('B3',await txt(B));
await A.locator('[data-a=rpBack]').click();console.log('A back',(await txt(A)).slice(0,120));
await A.locator('[data-a=rpNext]').click();
for(const x of [A,B]){await x.locator('[data-a=rpNext]').click().catch(()=>{});}
await A.locator('[data-a=rpStart]').click();await B.locator('[data-a=rpStart]').click();
await p.screenshot({path:'r5.png'});
console.log('A5',await txt(A));
const priv=await Promise.all([txt(A),txt(B)]);
console.log('leak A sees waiter secret?',/sold out/.test(priv[0]),' B sees nut allergy?',/allergic to nuts/.test(priv[1]));
await A.locator('[data-a=rpFinish]').click();await A.locator('[data-a=rpSubmit]').click();
console.log('teacher',(await txt(p.locator('#main'))).slice(0,400));
console.log('errors',errs);await b.close()})()

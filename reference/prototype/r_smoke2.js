const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
await p.waitForTimeout(300);
// Info gap preview
await p.locator('.it',{hasText:'Plan the weekend'}).locator('[data-a=tryAct]').click();
const A=p.locator('.ph').nth(0),B=p.locator('.ph').nth(1);
await A.locator('[data-a=go]').click();await B.locator('[data-a=go]').click();
await p.screenshot({path:'g0.png'});
await A.locator('input[data-ws]').nth(0).fill('Friday');await A.locator('input[data-ws]').nth(1).fill('wrong');
await A.locator('[data-a=igCheck]').click();
await B.locator('input[data-ws]').nth(0).fill('Lisbon');await B.locator('input[data-ws]').nth(1).fill('07:45');
await B.locator('[data-a=igCheck]').click();
await p.screenshot({path:'g1.png'});
console.log('B text:',(await B.innerText()).replace(/\n+/g,' | ').slice(0,300));
// Questionnaire real session
await p.click('[data-v=lib]');await p.locator('.it',{hasText:'Daily routines'}).locator('[data-a=launchAct]').click();await p.click('[data-a=createSession]');
await p.click('[data-a=demoClass]');await p.click('[data-a=start]');
const n=await p.locator('.ph').count();
for(let i=1;i<n;i++){const ph=p.locator('.ph').nth(i);await ph.locator('[data-a=go]').click();
 for(let r=0;r<3;r++){await ph.locator('[data-a=qnWho]').first().click();await ph.locator('[data-a=qnStart]').click();
  for(let q=0;q<4;q++){
   if(await ph.locator('textarea').count())await ph.locator('textarea').fill('7:30');
   else if(await ph.locator('input[type=number]').count())await ph.locator('input[type=number]').fill(String(6+i+q));
   else await ph.locator('[data-a=qnPick]').first().click();
   await ph.locator('[data-a=qnSave]').click();}}}
await p.screenshot({path:'q1.png'});
await p.click('[data-a=qnReveal]');await p.waitForTimeout(200);
await p.screenshot({path:'q2.png'});
console.log('errors',errs);await b.close()})()

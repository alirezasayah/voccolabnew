const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
await p.evaluate(()=>{renderAll()});
const T=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
await p.locator('.it',{hasText:'Information'}).locator('[data-a=simAct]').first().click();
T('config view',(await p.locator('#main').innerText()).includes('Simulate a class'));
await p.click('[data-a=simN][data-d="1"]');await p.click('.chipb:has-text("Group work")');
await p.click('[data-a=startSimGo]');await p.waitForTimeout(300);
T('lobby with 7 sim phones',await p.locator('.pw').count()==7);
T('banner',(await p.locator('#main').innerText()).includes('SIMULATION'));
T('grid view visible',await p.locator('#phones.grid').count()==1);
await p.screenshot({path:'g1.png'});
await p.click('[data-a=simNext]');await p.waitForTimeout(200); // start
await p.click('[data-a=simView][data-v=focus]');
T('focus shows one phone',await p.locator('.pw:visible').count()==1);
await p.click('[data-a=simFocus]:nth-of-type(3)').catch(()=>{});
await p.click('[data-a=simPause]');T('paused overlay',await p.locator('.ph.paused').count()>=1);await p.click('[data-a=simPause]');
await p.click('[data-a=simNext]'); // instr -> ...
for(let i=0;i<4;i++){await p.click('[data-a=simNext]').catch(()=>{})}
await p.click('[data-a=simBots][data-k=good]').catch(()=>{});
await p.screenshot({path:'g2.png'});
await p.click('[data-a=simRun]').catch(()=>{});await p.waitForTimeout(300);
const txt=await p.locator('#main').innerText();
T('report shown with SIMULATED',/SIMULATED REPORT/.test(txt)&&/Simulation checks/.test(txt));
await p.screenshot({path:'g3.png',fullPage:true});
await p.click('[data-a=nav][data-v=res]');
const rt=await p.locator('#main').innerText();T('results shows sim section separate',/Simulation reports/.test(rt)&&/No finished sessions yet/.test(rt));
console.log('errors',errs);await b.close()})()

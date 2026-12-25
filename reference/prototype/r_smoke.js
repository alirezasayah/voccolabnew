const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
await p.waitForTimeout(300);
// try quiz as student (speed)
await p.click('[data-a=tryAct]');await p.waitForTimeout(300);
const ph=p.locator('.ph').first();
await ph.locator('.opt').nth(1).click();await ph.locator('.pb').click();
await p.waitForTimeout(200);
await p.screenshot({path:'s1.png'});
await p.click('[data-a=closeQ]').catch(()=>{});await p.click('[data-a=reveal]').catch(()=>{});await p.waitForTimeout(200);
await p.screenshot({path:'s2.png'});
// info gap preview
await p.click('[data-v=lib]');await p.locator('[data-a=tryAct]').nth(1).click();await p.waitForTimeout(200);
await p.locator('.ph').nth(0).locator('[data-a=go]').click();await p.locator('.ph').nth(1).locator('[data-a=go]').click();
await p.locator('.ph').nth(1).locator('input[data-ws]').first().fill('Lisbon');
await p.screenshot({path:'s3.png'});
// fsw real flow
await p.click('[data-v=lib]');await p.locator('.it',{hasText:'Find someone who'}).locator('[data-a=launchAct]').click();await p.click('[data-a=createSession]');
await p.click('[data-a=demoClass]');await p.click('[data-a=start]');
for(let i=1;i<5;i++)await p.locator(".ph").nth(i).locator('[data-a=go]').click();
await p.locator(".ph").nth(1).locator("[data-a=fsPick]").first().click();await p.locator(".ph").nth(1).locator("[data-a=fsRecord]").click();
await p.screenshot({path:'s4.png'});
console.log('errors',errs);await b.close()})()

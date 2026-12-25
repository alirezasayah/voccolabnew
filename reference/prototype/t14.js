const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const T=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
await p.evaluate(()=>renderAll());
await p.locator('.it',{hasText:'Present simple'}).locator('[data-a=editAct]').click();
await p.click('[data-a=cardsInit]');
const n0=await p.evaluate(()=>E.act.pre.inst.cards.length);
await p.click('[data-a=addCard]');await p.click('[data-a=dupCard][data-i="0"]');
T('add+duplicate',await p.evaluate(()=>E.act.pre.inst.cards.length)==n0+2);
const t1=await p.evaluate(()=>E.act.pre.inst.cards.map(c=>c.id).join('|'));
await p.click('[data-a=mvI][data-i="1"][data-d="-1"]');
T('reorder',await p.evaluate(()=>E.act.pre.inst.cards.map(c=>c.id).join('|'))!=t1);
await p.click('[data-a=delI][data-i="0"]');T('delete',await p.evaluate(()=>E.act.pre.inst.cards.length)==n0+1);
await p.locator('input[data-cimg]').first().setInputFiles('img.png');await p.waitForTimeout(300);
T('image attached',await p.evaluate(()=>!!E.act.pre.inst.cards[0].img));
const out=[];for(const pos of ['before','between','end','bg','after']){await p.click(`[data-a=cardPos][data-i="0"][data-v=${pos}]`);const h=await p.evaluate(()=>instScreen(E.act,0,''));out.push(pos+':'+(pos=='bg'?/bgc/.test(h):/cim/.test(h)))}
console.log(out.join(' '));
await p.click('[data-a=cardPos][data-i="0"][data-v=between]');
await p.locator('.ph[data-mode=mirror]').first().scrollIntoViewIfNeeded();
await p.locator('.ph[data-mode=mirror]').first().screenshot({path:'c1.png'});
await p.click('[data-a=cardsReset]');T('reset to auto',await p.evaluate(()=>!E.act.pre.inst.cards));
console.log('errors',errs);await b.close()})()

const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1700,height:1100},hasTouch:true});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const ev=f=>p.evaluate(f),T=async x=>(await x.innerText()).replace(/\n+/g,' | ');const ok=(n,c)=>console.log((c?'PASS':'FAIL')+'  '+n);
const cdp=await ctx.newCDPSession(p);
const touch=async(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type=='touchEnd'?[]:[{x,y,id:1}]});
const ph=n=>p.locator('.ph[data-mode=real]').nth(n);
// ---- editor flow
await p.locator('[data-a=pickFam][data-v=ex]').first().click().catch(async()=>{await p.locator('[data-a=pickFam]').nth(1).click()});
ok('format picker lists Collaborative Board',(await T(p.locator('#main'))).includes('Collaborative Board'));
await p.locator('[data-a=newAct][data-fmt=board]').click();
ok('editor opens with default categorized board',(await T(p.locator('#main'))).includes('Board type'));
await p.locator('[data-a=setBT][data-v=mind]').click();
await p.locator('[data-bind="a.title"]').fill('Free time ideas');
await p.locator('[data-bind="a.instr"]').fill('Add ideas to the map.');
await p.locator('[data-bind="a.c.topic"]').fill('FREE TIME');
await p.locator('[data-bind="a.c.perms.approve"]').check();
console.log('issues:',await ev(()=>actIssues(E.act)));
await p.locator('[data-a=saveReady]').click();
ok('saved as Ready in library',await ev(()=>LIB.some(a=>a.title=='Free time ideas'&&a.status=='ready'&&a.c.type=='mind'&&a.c.perms.approve)));
// launch with override screen
const id=await ev(()=>LIB.find(a=>a.title=='Free time ideas').id);
await ev(`ACT.launchAct({id:'${id}'});renderAll()`);
await p.locator('[data-a=createSession]').click();
ok('lobby shows join code, no pair shuffle',(await T(p.locator('#main'))).includes('Join code')||(await T(p.locator('#main'))).includes('Learners join'));
await ev(()=>{const d=DEV[0];d.draft={code:S.code,name:'Mina'};ACT.join({},d);const e=addDev();e.draft={code:S.code,name:'Omid'};ACT.join({},e);renderAll()});
await p.locator('[data-a=start]').click();
ok('stage instructions (default on) -> learner sees instruction slide',(await T(ph(0))).includes('Instructions 1/'));
await p.locator('[data-a=instNext]').click();await p.locator('[data-a=instNext]').click().catch(()=>{});
for(let i=0;i<4&&await ev(()=>S.stage!='active');i++)await p.locator('[data-a=instNext]').click();
ok('board active',await ev(()=>S.stage)=='active');
// ---- touch on phone
await ph(0).locator('[data-in=bidea]').fill('Football');await ph(0).locator('[data-a=bsend]').tap();
ok('with approval: waiting state on author phone',(await T(ph(0))).includes('Waiting for approval'));
await p.locator('[data-a=bapp]').first().click();
const nid=await ev(()=>S.bd.items.find(i=>i.t=='Football').id);
const n=await ph(1).locator(`.bn[data-bi="${nid}"]`).boundingBox();
const before=await ev(`[S.bd.items.find(i=>i.id=='${nid}').x,S.bd.items.find(i=>i.id=='${nid}').y]`);
const cx=n.x+n.width/2,cy=n.y+n.height/2;
await touch('touchStart',cx,cy);for(let i=1;i<=8;i++)await touch('touchMove',cx+i*5,cy+i*4);await touch('touchEnd');
const after=await ev(`[S.bd.items.find(i=>i.id=='${nid}').x,S.bd.items.find(i=>i.id=='${nid}').y]`);
ok('touch drag moves node ('+before.map(Math.round)+' -> '+after.map(Math.round)+')',after[0]>before[0]&&after[1]>before[1]);
ok('teacher view follows',Math.abs(parseFloat(await p.locator(`[data-tb] .bn[data-bi="${nid}"]`).evaluate(e=>e.style.left))-after[0])<.5);
// touch tap select + tool
const n2=await ph(1).locator(`.bn[data-bi="${nid}"]`).boundingBox();
await touch('touchStart',n2.x+n2.width/2,n2.y+n2.height/2);await touch('touchEnd');
ok('touch tap selects (toolbar appears)',await ph(1).locator('[data-a=bconn]').count()==1);
// touch link handle
const root=await ph(1).locator('.bn.root').boundingBox(),lh=await ph(1).locator(`.lh[data-lh="${nid}"]`).boundingBox();
await touch('touchStart',lh.x+9,lh.y+9);for(let i=1;i<=8;i++)await touch('touchMove',lh.x+9+(root.x+root.width/2-lh.x-9)*i/8,lh.y+9+(root.y+root.height/2-lh.y-9)*i/8);await touch('touchEnd');
ok('touch drag from handle connects ideas',await ev(`S.bd.links.some(l=>(l.a=='root'&&l.b=='${nid}')||(l.b=='root'&&l.a=='${nid}'))&&S.bd.links.filter(l=>l.a=='root'&&l.b=='${nid}'||l.a=='${nid}'&&l.b=='root').length>=1`));
// list touch reorder
await ev(()=>{bop({k:'type',v:'bullet'},'T');['A','B','C'].forEach(t=>bop({k:'add',t},'T'));renderAll()});
await ev(()=>{window.__l=[];['pointerdown','pointermove','pointerup','pointercancel'].forEach(t=>document.addEventListener(t,e=>__l.push(t+':'+(e.target.className||e.target.tagName)),true))});await ev(()=>{const o=bdEnd;window.__g=[];document.addEventListener('pointerup',e=>__g.push(JSON.stringify({k:BDG&&BDG.k,moved:BDG&&BDG.moved,dead:BDG&&BDG.dead,tgt:BDG&&BDG.tgt,can:BDG&&BDG.can,pid:BDG&&BDG.pid,ep:e.pointerId})),true)});const rows=ph(1).locator('.br');const h=await rows.nth(0).locator('.bh').boundingBox(),tr=await rows.nth(2).boundingBox();
await touch('touchStart',h.x+8,h.y+8);for(let i=1;i<=8;i++)await touch('touchMove',h.x+8,h.y+8+(tr.y+tr.height*.9-h.y-8)*i/8);console.log('DBG',await p.evaluate(([x,y])=>({els:document.elementsFromPoint(x,y).slice(0,5).map(e=>e.tagName+'.'+e.className),g:BDG&&{k:BDG.k,moved:BDG.moved,tgt:BDG.tgt,cls:BDG.el.className}}),[h.x+8,tr.y+tr.height*.9]));await touch('touchEnd');
console.log(await ev(()=>JSON.stringify(__g)));console.log(await ev(()=>JSON.stringify([DEV.map(d=>d.err),S.bd.items.map(i=>i.t),S.bd.type])),JSON.stringify([h,tr]));ok('touch drag-reorder on handle ('+(await ph(0).locator('.br .bt').allInnerTexts()).map(x=>x.replace(/\n.*/,'')).join(',')+')',(await ph(0).locator('.br .bt').allInnerTexts()).map(x=>x.replace(/\n.*/,'')).join()!='Football,A,B,C');
await p.screenshot({path:'b3.png'});
await b.close();console.log('errors',errs)})()

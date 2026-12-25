const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1700,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const ev=f=>p.evaluate(f),T=async x=>(await x.innerText()).replace(/\n+/g,' | ');
const ph=n=>p.locator('.ph[data-mode=real]').nth(n);const tb=p.locator('[data-tb]');
const ok=(n,c)=>console.log((c?'PASS':'FAIL')+'  '+n);
const start=async(title,fn)=>{await ev(`(()=>{const a=clone(LIB.find(x=>x.title=='${title}'));preOf(a);a.pre.inst.on=false;startPreview(a);const d=addDev();d.pid=joinPart('Sara',true);renderAll()})()`)};
const send=async(i,txt)=>{await ph(i).locator('[data-in=bidea]').fill(txt);await ph(i).locator('[data-a=bsend]').click()};
const pos=async(id)=>ev(`(()=>{const i=S.bd.items.find(x=>x.id=='${id}');return[Math.round(i.x),Math.round(i.y)]})()`);
const drag=async(loc,dx,dy)=>{const bb=await loc.boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx/2,y+dy/2,{steps:3});await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up()};
// ===== MIND MAP =====
console.log('--- MIND MAP');
await start('Making friends');
ok('stage active',await ev(()=>S.stage)=='active');
ok('teacher sees board',await tb.locator('.bn').count()==4);
await send(0,'Classmates');
const idA=await ev(()=>S.bd.items.find(i=>i.t=='Classmates').id);
ok('2. Ali adds node; 3. Hamid sees it',await ph(1).locator(`.bn[data-bi="${idA}"]`).count()==1);
ok('   Sara and teacher see it',await ph(2).locator(`.bn[data-bi="${idA}"]`).count()==1&&await tb.locator(`.bn[data-bi="${idA}"]`).count()==1);
ok('   auto-connected to centre',await ev(()=>S.bd.links.some(l=>l.a=='root'&&l.b==S.bd.items.find(i=>i.t=='Classmates').id)));
const p0=await pos(idA);
await drag(ph(1).locator(`.bn[data-bi="${idA}"]`),-60,40);
const p1=await pos(idA);
ok('4. Hamid drags node ('+p0+' -> '+p1+')',p1[0]!=p0[0]||p1[1]!=p0[1]);
const tn=await tb.locator(`.bn[data-bi="${idA}"]`).evaluate(e=>[Math.round(parseFloat(e.style.left)),Math.round(parseFloat(e.style.top))]);
ok('5. teacher sees new position '+tn,tn[0]==p1[0]&&tn[1]==p1[1]);
ok('   Ali sees it too',(await ph(0).locator(`.bn[data-bi="${idA}"]`).evaluate(e=>Math.round(parseFloat(e.style.left))))==p1[0]);
// connection via select + Connect
const ids=await ev(()=>({s:S.bd.items.find(i=>i.t=='School').id,w:S.bd.items.find(i=>i.t=='Work').id}));
await ph(0).locator(`.bn[data-bi="${ids.s}"]`).click();
await ph(0).locator('[data-a=bconn]').click();
await ph(0).locator(`.bn[data-bi="${idA}"]`).click();
ok('6. Ali connects School-Classmates (tool)',await ev(`S.bd.links.some(l=>l.a=='${ids.s}'&&l.b=='${idA}')`));
ok('7. Hamid sees the connection line',await ph(1).locator('line[data-l]').count()==await ev(()=>S.bd.links.length));
// connection via drag handle
await ph(0).locator(`.bn[data-bi="${ids.w}"]`).click();
const h=await ph(0).locator(`.lh[data-lh="${ids.w}"]`).boundingBox();const tg=await ph(0).locator(`.bn[data-bi="${idA}"]`).boundingBox();
await p.mouse.move(h.x+9,h.y+9);await p.mouse.down();await p.mouse.move(tg.x+tg.width/2,tg.y+tg.height/2,{steps:6});await p.mouse.up();
ok('   Ali connects Work-Classmates (drag handle)',await ev(`S.bd.links.some(l=>l.a=='${ids.w}'&&l.b=='${idA}')`));
// sub-idea
await ph(2).locator(`.bn[data-bi="${ids.s}"]`).click();await send(2,'Group projects');
ok('   Sara adds sub-idea under School',await ev(`S.bd.links.some(l=>l.a=='${ids.s}'&&S.bd.items.find(i=>i.id==l.b).t=='Group projects')`));
// concurrent adds
await ph(0).locator('[data-in=bidea]').fill('Neighbours');await ph(1).locator('[data-in=bidea]').fill('Gym');
await Promise.all([ph(0).locator('[data-a=bsend]').click(),ph(1).locator('[data-a=bsend]').click()]);
const cnt=await ev(()=>({n:S.bd.items.filter(i=>i.t=='Neighbours').length,g:S.bd.items.filter(i=>i.t=='Gym').length,uniq:new Set(S.bd.items.map(i=>i.id)).size==S.bd.items.length}));
console.log(JSON.stringify(cnt),await ev(()=>JSON.stringify(DEV.map(d=>[d.err,d.bs]))),await ev(()=>JSON.stringify(DEV.map(d=>d.draft))),await ev(()=>S.bd.items.map(i=>i.t).join('|')));
ok('8. two learners add simultaneously (no loss/dupes)',cnt.n==1&&cnt.g==1&&cnt.uniq);
ok('   all four phones/teacher show both',(await T(tb)).includes('Neighbours')&&(await T(tb)).includes('Gym')&&(await T(ph(2))).includes('Gym'));
// edit conflict
await ev(`ACT.bedit({},DEV[1])`).catch(()=>{});
// lock
await p.locator('[data-a=block]').click();
const before=await ev(()=>S.bd.items.length);
await ph(0).locator('[data-in=bidea]').fill('blocked?').catch(()=>{});
ok('9. locked: input disabled',await ph(0).locator('[data-in=bidea]').isDisabled());
const e1=await ev(`bop({k:'add',t:'sneaky'},S.parts[0].id)`),e2=await ev(`bop({k:'move',id:'${idA}',x:5,y:5},S.parts[0].id)`);
ok('   locked: add and move rejected ('+e1+')',e1&&e2&&before==await ev(()=>S.bd.items.length));
ok('   teacher still can edit while locked',!(await ev(`bop({k:'add',t:'Teacher idea'},'T')`)));
await p.locator('[data-a=block]').click();
ok('10. unlocked: learner can add again',await ev(`bop({k:'add',t:'Back again'},S.parts[0].id)`)===null);
await p.screenshot({path:'b1.png'});await ph(0).screenshot({path:'b1_phone.png'});
// save & reopen
await p.locator('[data-a=bsave2]').click();
ok('11. teacher saves board',await ev(()=>BOARDS.length==1&&BOARDS[0].n>=8));
const nBefore=await ev(()=>S.bd.items.length);
await ev(()=>{S=null;DEV=[];V={v:'res'};renderAll()});
ok('    Results lists saved board',(await T(p.locator('#main'))).includes('Saved boards'));
await p.locator('[data-a=breopen]').first().click();
ok('    reopened with same items/links',await ev(()=>S.bd.items.length)==nBefore&&await ev(()=>S.bd.links.length)>=6);
console.log('errors',errs);await b.close()})()

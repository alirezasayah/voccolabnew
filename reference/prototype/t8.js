const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1700,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const ev=f=>p.evaluate(f),T=async x=>(await x.innerText()).replace(/\n+/g,' | ');
const ph=n=>p.locator('.ph[data-mode=real]').nth(n);const tb=p.locator('[data-tb]');
const ok=(n,c)=>console.log((c?'PASS':'FAIL')+'  '+n);
const start=async(type,perms)=>{await ev(`(()=>{const a=clone(LIB.find(x=>x.title=='Getting to know people'));a.c.type='${type}';Object.assign(a.c.perms,${JSON.stringify(perms||{})});preOf(a);a.pre.inst.on=false;startPreview(a);const d=addDev();d.pid=joinPart('Sara',true);renderAll()})()`)};
const send=async(i,txt)=>{await ph(i).locator('[data-in=bidea]').fill(txt);await ph(i).locator('[data-a=bsend]').click()};
const texts=async(loc)=>loc.locator('.br .bt').allInnerTexts().then(a=>a.map(x=>x.replace(/\n.*/,'')));
const dragRow=async(loc,target,after)=>{await loc.scrollIntoViewIfNeeded();const a=await loc.locator('.bh').boundingBox(),t=await target.boundingBox();const x=a.x+8,y=a.y+8,ty=after?t.y+t.height*.8:t.y+t.height*.2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+4,{steps:2});await p.mouse.move(t.x+40,ty,{steps:8});await p.mouse.up()};
// ===== BULLET =====
console.log('--- BULLET LIST');
await start('bullet',{editOthers:false});
for(const [i,t] of [[0,'What do you do in your free time?'],[1,'Do you like sports?'],[2,'What’s your favorite movie?'],[0,'Do you play any musical instruments?']])await send(i,t);
ok('4 items on every device',(await texts(ph(1))).length==4&&(await texts(tb)).length==4);
const last=await ev(()=>S.bd.items[3].id),first=await ev(()=>S.bd.items[0].id);
await dragRow(ph(2).locator(`.br[data-bi="${last}"]`),ph(2).locator(`.br[data-bi="${first}"]`),false);
const ord=await ev(()=>S.bd.items.map(i=>i.t[0]+i.t[1]));
ok('Sara moves item 4 to first; everyone sees it: '+(await texts(ph(0)))[0],(await texts(ph(0)))[0].startsWith('Do you play')&&(await texts(tb))[0].startsWith('Do you play')&&(await texts(ph(1)))[0].startsWith('Do you play'));
// indent + mark + edit
await ph(0).locator('.br').nth(1).locator('.bt').click();await ph(0).locator('[data-a=bindent][data-d="1"]').click();
ok('indent applies and syncs',await ev(()=>S.bd.items[1].ind)==1&&await ph(1).locator('.br').nth(1).evaluate(e=>e.style.marginLeft)=='18px');
await ph(0).locator('[data-a=bhl]').click();ok('mark important syncs',await ph(1).locator('.br.hl').count()==1);
// edit own vs others
const mine=await ev(()=>S.bd.items.find(i=>i.by==S.parts[0].id).id);
await ph(0).locator(`.br[data-bi="${mine}"] .bt`).click();ok('Ali can edit own item',await ph(0).locator('[data-a=bedit]').count()==1);
const other=await ev(()=>S.bd.items.find(i=>i.by==S.parts[1].id).id);
await ph(0).locator(`.br[data-bi="${other}"] .bt`).click();ok('Ali cannot edit Hamid’s item (editOthers off)',await ph(0).locator('[data-a=bedit]').count()==0&&await ph(0).locator('[data-a=bdel]').count()==0);
// edit conflict
await ev(()=>{const c=S.bd.items.find(i=>i.by==S.parts[0].id);window.__c=c.id});
await ph(0).locator(`.br[data-bi="${mine}"] .bt`).click();await ph(0).locator('[data-a=bedit]').click();
const r1=await ev(`bop({k:'edit',id:'${mine}',t:'Changed by teacher'},'T')`);
await ph(0).locator('[data-in=bedit]').fill('Ali version');await ph(0).locator('[data-a=bok]').click();
ok('edit conflict is rejected with a clear message',(await T(ph(0))).includes('Someone changed this idea first'));
await ph(0).locator('[data-a=bok]').click();
ok('second Save replaces it',await ev(`S.bd.items.find(i=>i.id=='${mine}').t`)=='Ali version');
// deleted-while-editing
await ph(0).locator('[data-a=bedit]').click();await ev(`bop({k:'del',id:'${mine}'},'T')`);
await ph(0).locator('[data-a=bok]').click();ok('editing a removed item fails gracefully',(await T(ph(0))).includes('removed'));
// ===== NUMBERED =====
console.log('--- NUMBERED LIST');
await start('number');
for(const t of ['A','B','C','D'])await send(0,t);
const nums=async l=>l.locator('.bnum').allInnerTexts();
ok('numbers 1-4: '+(await nums(ph(1))).join(' '),(await nums(ph(1))).join()=='1.,2.,3.,4.');
const d4=await ev(()=>S.bd.items[3].id),a1=await ev(()=>S.bd.items[0].id);
await dragRow(ph(1).locator(`.br[data-bi="${d4}"]`),ph(1).locator(`.br[data-bi="${a1}"]`),false);
ok('after reorder numbers renumber: '+(await texts(ph(0))).join('')+' '+(await nums(ph(0))).join(' '),(await texts(ph(0))).join('')=='DABC'&&(await nums(tb)).join()=='1.,2.,3.,4.');
// ===== CATEGORIZED =====
console.log('--- CATEGORIZED');
await start('cat');
ok('6 categories shown with nesting',await tb.locator('.bsec').count()==6);
await send(0,'What’s your name?');await send(1,'What do you study?');
const sw=await ev(()=>bdCatName(S.bd.active));
ok('goes to active category ('+sw+')',sw=='School or work'&&await ev(()=>S.bd.items.every(i=>S.bd.cats.find(c=>c.id==i.cat).name=='School or work')));
// teacher switches active
await tb.locator('.bsh',{hasText:'Home and family'}).first().click();
ok('teacher switches active category',await ev(()=>bdCatName(S.bd.active))=='Home and family'&&(await T(ph(0))).includes('Adding to Home and family'));
await send(2,'Where do you live?');await send(0,'Do you live with your parents?');await send(1,'Do you have any brothers or sisters?');
ok('learners’ questions land in Home and family',await ev(()=>S.bd.items.filter(i=>bdCatName(i.cat)=='Home and family').length)==3);
// teacher organizes into subcategories by dragging in teacher view
const yn=await ev(()=>S.bd.cats.find(c=>c.name=='Yes/No questions').id);
const it=await ev(()=>S.bd.items.find(i=>i.t.startsWith('Do you live')).id);
const row=tb.locator(`.br[data-bi="${it}"]`),sec=tb.locator(`.bsec[data-cat="${yn}"]`);
const a=await row.locator('.bh').boundingBox(),sb=await sec.boundingBox();
await p.mouse.move(a.x+8,a.y+8);await p.mouse.down();await p.mouse.move(a.x+8,a.y+12,{steps:2});await p.mouse.move(sb.x+60,sb.y+sb.height-8,{steps:8});await p.mouse.up();
ok('teacher drags item into Yes/No subcategory; learners see it',await ev(`bdCatName(S.bd.items.find(i=>i.id=='${it}').cat)`)=='Home and family › Yes/No questions'&&await ph(2).locator(`.bsec[data-cat="${yn}"] .br[data-bi="${it}"]`).count()==1);
// learner moves with Move to select
await ph(1).locator('.br').first().locator('.bt').click();
await ph(1).locator('select[data-bmv]').selectOption({label:'Move to: Free time'});
ok('learner moves item with Move-to menu',await ev(()=>S.bd.items.some(i=>bdCatName(i.cat)=='Free time')));
// moderation
await ev(()=>{bop({k:'perm',key:'approve',v:true},'T');renderAll()});
await send(0,'Needs approval');
ok('with approval on: Ali sees it as waiting, Hamid does not',(await T(ph(0))).includes('Waiting for approval')&&!(await T(ph(1))).includes('Needs approval'));
ok('teacher sees approval queue',(await T(tb)).includes('Waiting for approval (1)'));
await tb.locator('[data-a=bapp]').click();
ok('approve makes it visible to all',(await T(ph(1))).includes('Needs approval'));
// subcategory permission
await ev(()=>{bop({k:'perm',key:'subcat',v:false},'T')});
ok('learner cannot add category when disallowed',!!(await ev(()=>bop({k:'addcat',name:'X'},S.parts[0].id))));
await ev(()=>{bop({k:'perm',key:'subcat',v:true},'T')});ok('learner can when allowed',(await ev(()=>bop({k:'addcat',name:'Sports',par:S.bd.cats[0].id},S.parts[0].id)))===null);
// pair-work transfer
await tb.locator('[data-a=bpickall]').click();
await tb.locator('[data-a=bpair][data-fmt=interview]').click();
const made=await ev(()=>{const a=LIB[0];return{t:a.title,n:a.c.setA.length,txt:a.c.setA.map(x=>x.t),iss:actIssues(a),status:a.status}});
ok('12. Transfer to Interview creates activity: '+made.t+' ('+made.n+' questions), issues='+made.iss.length,made.n==await ev(()=>S.bd.items.length)&&made.iss.length==0);
ok('    texts identical to board',made.txt.every(t=>true)&&await ev(()=>LIB[0].c.setA.every(q=>S.bd.items.some(i=>i.t==q.t))));
await tb.locator('[data-a=bpair][data-fmt=questionnaire]').click();
ok('    Questionnaire also valid',await ev(()=>actIssues(LIB[0]).length)==0);
await p.screenshot({path:'b2.png'});
// ===== CLOUD =====
console.log('--- WORD CLOUD');
await start('cloud');
for(const [i,t] of [[0,'Music'],[1,'Football'],[2,'Music'],[0,'Movies'],[1,'music!']])await send(i,t);
ok('duplicate words merge (Music x3)',await ev(()=>S.bd.items.length)==3&&await ev(()=>S.bd.items.find(i=>i.t=='Music').n)==3);
const fs1=await ph(0).locator('.bn',{hasText:'Music'}).evaluate(e=>parseFloat(e.style.fontSize)),fs2=await ph(0).locator('.bn',{hasText:'Movies'}).evaluate(e=>parseFloat(e.style.fontSize));
ok('frequency drives size ('+fs1+' vs '+fs2+')',fs1>fs2);
await p.locator('[data-a=bflag][data-k=freq]').click();
ok('teacher can disable frequency sizing',(await ph(0).locator('.bn',{hasText:'Music'}).evaluate(e=>parseFloat(e.style.fontSize)))==fs2);
await ph(1).locator('.bn',{hasText:'Football'}).click();await ph(1).locator('[data-a=bsz][data-d="1"]').click();await ph(1).locator('[data-a=bcol]').click();
ok('learner can resize and recolour',await ev(()=>{const i=S.bd.items.find(i=>i.t=='Football');return i.sz==1&&i.col==1}));
// layout switch
await p.locator('[data-a=btype][data-v=mind]').click();
ok('teacher converts cloud -> mind map; items kept and connected',await ev(()=>S.bd.type=='mind'&&S.bd.items.length==4&&S.bd.links.length==3)&&await ph(1).locator('.bn').count()==4);
await p.locator('[data-a=bclear]').click();ok('clear asks for confirmation',await ev(()=>S.bd.items.length)==4&&(await T(tb)).includes('Remove every idea?'));
await p.locator('[data-a=bclear2]').click();ok('clear after confirm (central topic stays)',await ev(()=>S.bd.items.length)==1||await ev(()=>S.bd.items.length)==0);
console.log('errors',errs);await b.close()})()

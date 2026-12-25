const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
await p.addScriptTag({content:require('fs').readFileSync('mbfx.js','utf8')});
await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
let fails=0;const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(typeof x=='string'?x:JSON.stringify(x))))};
const start=async(fmt,n,mut,mode)=>{await p.evaluate(([fmt,n,mut,mode])=>{const a=MBX.mk(fmt,n);a.mode=mode||'solo';pmOf(a);a.pre.inst.on=false;if(mut)new Function('a','MBX',mut)(a,MBX);window.__a=a;startPreview(a);renderAll()},[fmt,n,mut||'',mode||'solo']);await p.waitForTimeout(80)};
const ph=i=>p.locator('.ph').nth(i||0);
const txt=async l=>(await l.innerText()).replace(/\n+/g,' | ');
const st=()=>p.evaluate(()=>{const s=mbSt(S.parts[0].id);return JSON.parse(JSON.stringify(s))});
// ===== 1 Match pairs, many items
await start('mpairs',12);
let P=ph(0);
const idsA=await P.locator('[data-a=mbA]').evaluateAll(e=>e.map(x=>x.dataset.v));
ok('M1 12 cards in each active column',idsA.length==12&&await P.locator('[data-a=mbB]').count()==12);
// link first 3 correctly via taps
for(const id of idsA.slice(0,3)){await P.locator(`[data-a=mbA][data-v="${id}"]`).click();await P.locator(`[data-a=mbB][data-v="${id}"]`).click()}
ok('M2 links are editable before checking (nothing completed yet)',(await st()).done.length==0&&Object.keys((await st()).links).length==3);
// unlink one by tapping it
await P.locator(`[data-a=mbA][data-v="${idsA[2]}"]`).click();ok('M3 tapping a linked card undoes the link',Object.keys((await st()).links).length==2);
await P.locator(`[data-a=mbA][data-v="${idsA[2]}"]`).click();await P.locator(`[data-a=mbB][data-v="${idsA[2]}"]`).click();
// add one wrong link: A of idsA[3] with B of idsA[4]
await P.locator(`[data-a=mbA][data-v="${idsA[3]}"]`).click();await P.locator(`[data-a=mbB][data-v="${idsA[4]}"]`).click();
await P.locator('[data-a=mbCheck]').click();
let s1=await st();
ok('M4 correct pairs leave the active area',s1.done.length==3&&await P.locator('[data-a=mbA]').count()==9&&await P.locator('[data-a=mbB]').count()==9,[s1.done.length]);
ok('M5 completed section shows compact summary with count',/Completed \(3\/12\)/.test(await txt(P)));
await P.locator('[data-a=mbTog]').first().click();ok('M6 completed pairs can be reviewed (expand)',await P.locator('.mbdr').count()==3);
ok('M7 wrong link released, feedback shown, can retry',Object.keys(s1.links).length==0&&/not right|Check the marked|correct/i.test(await txt(P.locator('.mbfb'))));
ok('M8 points: 3 correct = 30',(await p.evaluate(()=>S.scores[S.parts[0].id]))==30);
await p.screenshot({path:'m1.png'});
// ===== 2 Sort It many items: fixed container size
await start('sortit',10);P=ph(0);
const cat0=P.locator('[data-a=mbC]').first();const box0=await cat0.evaluate(e=>({width:e.offsetWidth,height:e.offsetHeight}));
const items=await p.evaluate(()=>{const c=S.act.c;return c.cats.map(k=>k.items.map(i=>i.id))});
const cats=await p.evaluate(()=>S.act.c.cats.map(k=>k.id));
for(let i=0;i<6;i++){await P.locator(`[data-a=mbI][data-v="${items[0][i]}"]`).click();await P.locator(`[data-a=mbC][data-v="${cats[0]}"]`).click()}
const box1=await P.locator('[data-a=mbC]').first().evaluate(e=>({width:e.offsetWidth,height:e.offsetHeight}));
ok('S1 category container keeps its size while 6 items are added',Math.abs(box0.height-box1.height)<1&&Math.abs(box0.width-box1.width)<1,[box0,box1]);
ok('S2 counter shows progress',/6\/10/.test(await txt(P.locator('[data-a=mbC]').first())));
ok('S3 category shows at most 3 stacked items + overflow',await P.locator('[data-a=mbC]').first().locator('.mbsi').count()<=4);
// wrong placement
const w=items[1][0];await P.locator(`[data-a=mbI][data-v="${w}"]`).click();await P.locator(`[data-a=mbC][data-v="${cats[0]}"]`).click();
let s2=await st();ok('S4 wrong item stays in the bank and can be retried',s2.bank.includes(w)&&!s2.placed[cats[0]].includes(w)&&s2.wrong==1&&await P.locator(`[data-a=mbI][data-v="${w}"]`).count()==1);
ok('S5 brief feedback shown',/Not in/.test(await txt(P.locator('.mbfb'))));
await P.locator(`[data-a=mbI][data-v="${w}"]`).click();await P.locator(`[data-a=mbC][data-v="${cats[1]}"]`).click();ok('S6 retry in right category works',(await st()).placed[cats[1]].includes(w));
// category-first alternative
const w2=items[1][1];await P.locator(`[data-a=mbC][data-v="${cats[1]}"]`).click();await P.locator(`[data-a=mbI][data-v="${w2}"]`).click();ok('S7 tap category then item also works',(await st()).placed[cats[1]].includes(w2));
// ===== 3 Sentence builder
await start('sbuild',2);P=ph(0);
let bank=await P.locator('[data-a=mbW]').evaluateAll(e=>e.map(x=>x.innerText));
const sent=await p.evaluate(()=>S.act.c.items.find(i=>i.id==mbSt(S.parts[0].id).order[0]).text);
ok('SB1 slots visible before any tap',await P.locator('.mbsl.empty').count()==sent.split(' ').length);
const words=sent.split(' ');
// tap first bank word -> first slot
const first=bank[0];await P.locator('[data-a=mbW]').first().click();
ok('SB2 tapping a word fills the first empty slot',(await P.locator('.mbsl').first().innerText()).trim()==first);
await P.locator('.mbsl[data-a=mbS]').first().click();
ok('SB3 tapping a placed word returns it to the bank',await P.locator('.mbsl.empty').count()==words.length&&await P.locator('[data-a=mbW]').count()==words.length);
// fill wrongly in bank order, check does not run automatically
for(let i=0;i<words.length;i++)await P.locator('[data-a=mbW]').first().click();
ok('SB4 no feedback before pressing Check',await P.locator('.mbfb.ok,.mbfb.bad').count()==0&&(await st()).wrong==0);
// change order before checking: remove the last word and re-add
await P.locator('.mbsl[data-a=mbS]').last().click();ok('SB5 can edit before checking',await P.locator('[data-a=mbW]').count()==1);
await P.locator('[data-a=mbW]').first().click();
await P.locator('[data-a=mbSCheck]').click();
const afterBad=await st();
if(afterBad.wrong){ok('SB6 wrong sentence: feedback, stays editable, correct sentence not revealed',/Not quite/.test(await txt(P))&&!(await txt(P)).includes(sent)&&await P.locator('.mbsl[data-a=mbS]').count()==words.length)}
// now solve correctly
for(let i=0;i<words.length;i++)if(await P.locator('.mbsl[data-a=mbS]').count())await P.locator('.mbsl[data-a=mbS]').first().click();
for(const w of words){await P.locator('[data-a=mbW]',{hasText:new RegExp('^'+w.replace(/[.]/g,'\\.')+'$')}).first().click()}
await P.locator('[data-a=mbSCheck]').click();
const sd=await st();ok('SB7 correct sentence completes and awards points',/Correct/.test(await txt(P))&&sd.got==1&&(await p.evaluate(()=>S.scores[S.parts[0].id]))>=5);
ok('SB8 completed list appears and next is student-controlled',/Completed \(1\/2\)/.test(await txt(P))&&await P.locator('[data-a=mbNext]').count()==1);
// ===== 4 Domino
await start('domino',5);P=ph(0);
ok('D1 chain starts with one tile, others in bank',await P.locator('.mbchain .mbt').count()>=2&&await P.locator('[data-a=mbTile]').count()==4);
const dom=await p.evaluate(()=>mbItems(S.act).map(x=>x.id));
await P.locator(`[data-a=mbTile][data-v="${dom[3]}"]`).click();await P.locator('[data-a=mbEnd]').click();
let sdm=await st();ok('D2 wrong tile returns to the bank',sdm.chain.length==1&&sdm.bank.includes(dom[3])&&sdm.wrong==1);
await P.locator(`[data-a=mbTile][data-v="${dom[1]}"]`).click();await P.locator('[data-a=mbEnd]').click();
sdm=await st();ok('D3 correct tile stays in the chain (tap-only)',sdm.chain.length==2&&sdm.chain[1]==dom[1]);
await P.locator('[data-a=mbEnd]').click();await P.locator(`[data-a=mbTile][data-v="${dom[2]}"]`).click();ok('D4 end-first order also works',(await st()).chain.length==3);
ok('D5 chain scrolls horizontally instead of growing',await P.locator('.mbchain').evaluate(e=>getComputedStyle(e).overflowX=='auto'||getComputedStyle(e).overflowX=='scroll'));
// ===== 5 Memory
await start('memory',6);P=ph(0);
ok('MM1 cards start hidden',await P.locator('.mbm.up').count()==0&&await P.locator('.mbm').count()==12);
const mm=await p.evaluate(()=>mbSt(S.parts[0].id).cards.map(c=>c.p));
const i0=0,j0=mm.findIndex((x,k)=>k!=0&&x==mm[0]);
await P.locator(`[data-a=mbF][data-v="${i0}"]`).click();await P.locator(`[data-a=mbF][data-v="${j0}"]`).click();
ok('MM2 matched pair stays visible',await P.locator('.mbm.ok').count()==2&&(await st()).matched.length==1);
const k1=mm.findIndex((x,k)=>x!=mm[0]&&!(k==0)),k2=mm.findIndex((x,k)=>k!=k1&&x!=mm[0]&&x!=mm[k1]);
await P.locator(`[data-a=mbF][data-v="${k1}"]`).click();await P.locator(`[data-a=mbF][data-v="${k2}"]`).click();
ok('MM3 mismatch shows two cards then flips back',await P.locator('.mbm.up:not(.ok)').count()==2);
await p.waitForTimeout(1400);ok('MM4 mismatched cards flip back automatically',await P.locator('.mbm.up:not(.ok)').count()==0&&(await st()).miss==1);
// ===== mobile width layout for all formats
for(const fmt of ['mpairs','domino','sbuild','sortit','memory']){await start(fmt,fmt=='sortit'?8:8);
 const m=await p.evaluate(()=>{const e=document.querySelector('.ph');e.style.width='320px';const sc=e.querySelector('.pscroll');return{cw:sc.clientWidth,sw:sc.scrollWidth}});
 ok('MOB '+fmt+' no horizontal overflow at 320px',m.sw<=m.cw+1,m)}
console.log('FAILS',fails,'errors',errs);await b.close()})()

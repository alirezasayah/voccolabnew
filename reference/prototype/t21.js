const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:1100}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
let fails=0;const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(typeof x=='string'?x:JSON.stringify(x))))};
const main=async()=>(await p.locator('#main').innerText()).replace(/\n+/g,' | ');
const png=require('fs').readFileSync('img.png');
// ---- UI creation
await p.locator('[data-a=pickFam][data-v=ex]').click();
await p.locator('.fmt',{hasText:'Interview'}).first().click();
ok('U1 editor opens for Interview with pair default',/Pair work/.test(await main())&&/Partner A|Question set/.test(await main()));
ok('U2 Class activity chip enabled',await p.locator('[data-a=setPM][data-v=class]').count()==1);
await p.locator('[data-bind="a.title"]').fill('Weekend talk');
await p.locator('[data-bind="a.instr"]').fill('Listen and answer when asked.');
await p.locator('[data-a=setPM][data-v=class]').click();
let m=await main();
ok('U3 class config appears, pair settings gone',/Class activity format/.test(m)&&/Who speaks/.test(m)&&/Timing/.test(m)&&/Scoring/.test(m)&&!/Reciprocal/.test(m)&&!/Pairing/.test(m),m.slice(0,300));
ok('U4 four formats offered',['Teacher-led interview','Question round','Picture / media discussion','Open-class discussion'].every(x=>m.includes(x)));
// questions CRUD
await p.locator('[data-bind="a.c.cls.qs.0.t"]').fill('What did you do?');
await p.locator('[data-a=addI][data-l="a.c.cls.qs"]').click();
await p.locator('[data-bind="a.c.cls.qs.1.t"]').fill('Where did you go?');
await p.locator('[data-a=addI][data-l="a.c.cls.qs"]').click();
await p.locator('[data-bind="a.c.cls.qs.2.t"]').fill('Who was there?');
await p.locator('[data-a=mvI][data-l="a.c.cls.qs"][data-i="2"][data-d="-1"]').click();
let qs=await p.evaluate(()=>E.act.c.cls.qs.map(q=>q.t));
ok('U5 add/edit/reorder questions',JSON.stringify(qs)==JSON.stringify(['What did you do?','Who was there?','Where did you go?']),qs);
await p.locator('[data-a=delI][data-l="a.c.cls.qs"][data-i="1"]').click();
qs=await p.evaluate(()=>E.act.c.cls.qs.map(q=>q.t));
ok('U6 delete question',qs.length==2&&qs[1]=='Where did you go?',qs);
// material upload
await p.locator('[data-a=addI][data-l="a.c.cls.mats"]').click();
await p.locator('input[data-mimg="a.c.cls.mats.0.img"]').setInputFiles({name:'a.png',mimeType:'image/png',buffer:png});
await p.waitForFunction(()=>E.act.c.cls.mats[0].img.startsWith('data:image'));
ok('U7 image uploaded and shown in preview card',await p.locator('#main .clm img').count()>=1);
await p.locator('[data-bind="a.c.cls.vocab"]').fill('I think that...\nIn my opinion...');
// media format needs picture; switch and check preset
await p.locator('[data-a=clFmt][data-v=round]').click();
let c=await p.evaluate(()=>E.act.c.cls);
ok('U8 round preset: random, everyone, one at a time',c.fmt=='round'&&c.sel=='random'&&c.rules.all&&c.pres=='one',c);
await p.locator('[data-a=clFmt][data-v=open]').click();
c=await p.evaluate(()=>E.act.c.cls);m=await main();
ok('U9 open preset: volunteer, no order control, respond on',c.sel=='open'&&c.rules.respond&&!/Order I follow/.test(m)&&/learners raise a hand/.test(m),m.slice(0,100));
await p.locator('[data-a=clFmt][data-v=teacher]').click();
await p.locator('[data-bind="a.c.cls.time.mode"]').selectOption('perq');
await p.locator('[data-bind="a.c.cls.time.perq"]').fill('45');
await p.locator('[data-bind="a.c.cls.score.perf"]').check();
await p.locator('[data-bind="a.c.cls.rules.all"]').check();
await p.locator('[data-bind="a.c.cls.sel"]').selectOption('random');
c=await p.evaluate(()=>E.act.c.cls);
ok('U10 settings bound',c.time.mode=='perq'&&c.time.perq=='45'&&c.score.perf===true&&c.rules.all===true&&c.sel=='random',c);
await p.locator('[data-a=saveReady]').click();
const saved=await p.evaluate(()=>{const a=LIB.find(x=>x.title=='Weekend talk');return a&&{status:a.status,mode:a.mode,cls:a.c.cls}});
ok('U11 saved as Ready',saved&&saved.status=='ready'&&saved.mode=='class'&&saved.cls.qs.length==2&&saved.cls.mats[0].img.startsWith('data:'),saved&&saved.status);
// reopen
await p.evaluate(()=>{V={v:'lib'};E=null;renderAll()});
await p.evaluate(()=>{const a=LIB.find(x=>x.title=='Weekend talk');E={act:clone(a),dirty:false};V={v:'edit'};renderAll()});
ok('U12 reopen shows saved config',await p.locator('[data-bind="a.c.cls.time.perq"]').inputValue()=='45'&&await p.locator('[data-bind="a.c.cls.sel"]').inputValue()=='random');
// pair/group preserved
await p.locator('[data-a=setPM][data-v=pair]').click();
ok('U13 back to pair shows original pair editor with data intact',/Reciprocal/.test(await main())&&await p.evaluate(()=>E.act.c.setA.length>=1&&E.act.c.cls.qs.length==2));
await p.locator('[data-a=setPM][data-v=group]').click();
ok('U14 group still supported',await p.evaluate(()=>E.act.mode)=='group');
// ---- validation
const V1=await p.evaluate(()=>{const o={};const mk=f=>{const a=newAct('ex','interview');a.title='t';a.instr='i';a.mode='class';pmOf(a);a.c.cls.fmt=f;a.c.cls.qs=[{id:'q',t:'Q'}];return a};
 let a=mk('media');o.media=actIssues(a);a.c.cls.mats=[{id:'m',t:'',img:'data:image/png;base64,AAA'}];o.media2=actIssues(a);
 a=mk('teacher');a.c.cls.qs=[{id:'q',t:' '}];o.teach=actIssues(a);
 a=mk('open');a.c.cls.qs=[];o.open=actIssues(a);
 a=mk('round');a.c.cls.time={mode:'overall',overall:0,perq:60};o.tm=actIssues(a);
 return o});
ok('V1 media needs picture',V1.media.some(x=>/picture/i.test(x))&&!V1.media2.length,V1);
ok('V2 empty question rejected',V1.teach.some(x=>/question/i.test(x)));
ok('V3 open needs prompt',V1.open.some(x=>/prompt/i.test(x)));
ok('V4 timer validated',V1.tm.some(x=>/minutes/i.test(x)));
// ---- legacy tasks
const L=await p.evaluate(()=>{const a=newAct('ex','interview');a.title='Old';a.instr='x';a.c.setA[0].t='Q1';delete a.c.cls;a.mode='pair';const before=JSON.stringify(a.c.setA);pmOf(a);const iss=actIssues(a);startPreview(a);renderAll();return{iss,has:!!a.c.cls,g:S.groups.length,same:before==JSON.stringify(a.c.setA)}});
ok('L1 old Interview migrates additively and is valid',L.iss.length==0&&L.has&&L.same,L);
ok('L2 pair preview still makes a pair',L.g==1);
console.log('errors',errs.length,errs.slice(0,3));
console.log(fails?'FAILS '+fails:'ALL PASS');await b.close()})();

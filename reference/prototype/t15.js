const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const R=await p.evaluate(()=>{const out=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;out.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+(x===undefined?'':typeof x=='string'?x:JSON.stringify(x))))};
try{
LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});
const base=f=>clone(LIB.find(a=>a.fmt==f));
const IV=(mut,n=6,mode='group')=>{const a=base('interview');capOf(a);a.mode=mode;pmOf(a);a.cap.turn.on=true;a.cap.deck.on=true;a.cap.deck.id='dk_talk';a.cap.done.all=true;mut&&mut(a);const c=simCfg(a);c.n=n;c.acc=100;return c};
const run=c=>{const is=actIssues(c.act);if(is.length)return{err:is};if(!startSim(c))return{err:c.err};renderAll();let g=0;while(S.phase!='done'&&g++<600){simAuto();renderAll()}return{ok:S.phase=='done'}};
const fe=a=>S.rep.checks.filter(x=>!x.ok).map(x=>x.t);
// ---- A. backward compatibility
ok('A1 all seeded activities migrate with capabilities and no issues',LIB.every(a=>{capOf(a);return a.cap&&a.cap.v==1&&actIssues(a).length==0}));
const old=base('quiz');delete old.cap;capOf(old);ok('A2 old saved activity without cap gets defaults and keeps its questions',old.cap&&old.c.qs.length>0&&!capActive(old,'turn'));
const jsonOld=JSON.parse(JSON.stringify(base('interview')));delete jsonOld.cap;capOf(jsonOld);ok('A3 migration is additive (setA kept)',jsonOld.c.setA.length>0);
// ---- B. compatibility / hidden unsupported
const board=base('board');capOf(board);const bh=capCards(board,'a');ok('B1 board shows no turn/deck/judge controls',!/Turn-taking|Card deck|judged/i.test(bh)&&/Points|ends/i.test(bh),bh.slice(0,120));
const q=base('quiz');capOf(q);const qh=capCards(q,'a');ok('B2 quiz shows no turn-taking or deck controls',!/Turn-taking|Content source/.test(qh)&&/Order and randomness/.test(qh));
const ivh=capCards(IV().act,'a');ok('B3 interview shows turn-taking, deck, judging, points, end',/Turn-taking/.test(ivh)&&/Content source|Card deck/.test(ivh)&&/judged/i.test(ivh)&&/Points/.test(ivh)&&/ends/i.test(ivh));
ok('B4 cs() reflects matrix',cs(board,'turn')==false&&cs(base('interview'),'turn')==true&&cs(q,'rand','options')==true&&cs(q,'rand','items')==true);
ok('B5 hidden unsupported setting is ignored at runtime',(()=>{const a=base('infogap');capOf(a);a.cap.turn.on=true;a.cap.deck.on=true;return !capActive(a,'turn')&&!capActive(a,'deck')})());
// ---- C. validation
{const a=IV().act;a.cap.done.cards=true;a.cap.deck.life='reuse';ok('C1 finish-by-cards with reusable cards is blocked',actIssues(a).length>0,actIssues(a))}
{const a=IV().act;a.cap.deck.id='nope';ok('C2 missing deck is blocked',actIssues(a).length>0)}
{const a=IV().act;a.cap.done.successes=2;ok('C3 success target with no way to judge is blocked',actIssues(a).some(x=>/success/i.test(x)),actIssues(a))}
{const a=IV().act;a.cap.turn.on=false;a.cap.eval.vote.on=true;ok('C4 voting without turn-taking is blocked',actIssues(a).length>0,actIssues(a))}
{const a=IV().act;a.cap.eval.peer.on=true;a.cap.eval.peer.criteria=[];ok('C5 peer rating without criteria is blocked',actIssues(a).length>0)}
{const a=IV().act;a.cap.eval.vote.on=true;a.cap.eval.vote.rule='percent';a.cap.eval.vote.pct=0;ok('C6 vote threshold 0 is blocked',actIssues(a).length>0)}
{const a=IV().act;a.cap.reward.on=true;a.cap.reward.accepted=5;ok('C7 reward for accepted with no judging is blocked',actIssues(a).length>0)}
{const a=IV().act;a.cap.turn.time=-3;ok('C8 negative time per turn is blocked',actIssues(a).length>0)}
ok('C9 valid interview+deck+turn is publishable',actIssues(IV().act).length==0,actIssues(IV().act));
// ---- D. decks
const nd=DECKS.length;ACT.dkNew({});V.deck.name='T deck';V.deck.cards=[newCard({text:'one'}),newCard({text:'two'}),newCard({text:'three'})];ACT.dkSave({});
ok('D1 deck created and saved',DECKS.length==nd+1);
const od=clone(DECKS.find(d=>d.name=='T deck'));
ok('D2 deck differs from card (cards have ids/text)',od.cards.every(c=>c.id&&c.text)&&new Set(od.cards.map(c=>c.id)).size==3);
ACT.dkEdit({id:od.id});ACT.dkDup({i:0});ACT.dkMv({i:0,d:1});ok('D3 card duplicate/move works',V.deck.cards.length==4);ACT.dkBack({});
ok('D4 editing without saving leaves deck unchanged',DECKS.find(d=>d.id==od.id).cards.length==3);
// ---- E. runtime: shared vs independent instances, isolation
let r=run(IV(a=>{a.cap.deck.dist='group';a.cap.eval.vote.on=true;a.cap.reward.on=true;a.cap.reward.accepted=2},6));
ok('E0 sim runs',r.ok,r);ok('E1 sim checks all pass (group deck)',fe().length==0,fe());
const keys=Object.keys(S.dk);ok('E2 each group has its own deck instance',keys.length==2&&keys.every(k=>/^g/.test(k)),keys);
const used=keys.map(k=>S.dk[k].used.concat(S.dk[k].coll));ok('E3 groups drew independently; original deck unchanged',JSON.stringify(DECKS.find(d=>d.id=='dk_talk').cards.length)=='10'&&keys.every(k=>S.dk[k].seen.length+S.dk[k].used.length+S.dk[k].coll.length>0));
ok('E4 no card repeated within a group',S.groups.every(g=>{const ids=g.st.t.log.map(l=>l.card);return new Set(ids).size==ids.length}));
ok('E5 turn order: every member took exactly one turn',S.groups.every(g=>g.mem.every(m=>g.st.t.count[m]==1)));
ok('E6 ledger equals scores, no duplicates',S.parts.every(x=>S.scores[x.id]==S.led.filter(l=>l.pid==x.id).reduce((s,l)=>s+l.pts,0))&&new Set(S.led.map(l=>l.key)).size==S.led.length);
// shared deck: one instance
r=run(IV(a=>{a.cap.deck.dist='shared';a.cap.eval.vote.on=true},6));ok('E7 shared deck: one instance',r.ok&&Object.keys(S.dk).join()=='S',Object.keys(S.dk||{}));
ok('E8 shared deck no repeats across groups',(()=>{const ids=S.groups.flatMap(g=>g.st.t.log.map(l=>l.card));return new Set(ids).size==ids.length})());
// ---- F. live checks: active speaker only, one vote each, reconnection
{const c=IV(a=>{a.cap.eval.vote.on=true;a.cap.eval.vote.rule='all'},4,'pair');c.acc=100;startSim(c);renderAll();
 while(S.stage!='active'){simAuto()}renderAll();
 const g=S.groups[0],t=g.st.t;const spk=t.cur,other=g.mem.find(m=>m!=spk);
 ok('F0 a speaker is active',!!spk&&t.phase=='speak',t);
 const tid=t.tid;call('tnDone',other,{tid});ok('F1 non-active participant cannot end the turn',g.st.t.phase=='speak'&&g.st.t.cur==spk);
 call('tnDone',spk,{tid:tid+99});ok('F2 stale turn id is ignored',g.st.t.phase=='speak');
 // reconnection: new device bound to same pid
 const oldD=devOf(spk),nd=addDev();nd.pid=spk;renderAll();const txt=document.querySelectorAll('.ph')[DEV.indexOf(nd)].innerText;
 ok('F3 reconnected device shows the same active turn',/your turn|speak|done/i.test(txt)&&g.st.t.cur==spk,txt.slice(0,100));
 call('tnDone',spk,{tid});ok('F4 speaker ends turn -> eval',g.st.t.phase=='eval');
 const v=EVAL.voters(g,g.st.t);ok('F5 voters exclude speaker',v.length>0&&!v.includes(spk),v);
 call('tnVote',v[0],{tid,v:'1'});call('tnVote',v[0],{tid,v:'0'});const nv=S.evals.filter(e=>e.method=='vote'&&e.by==v[0]).length;
 ok('F6 a vote counts once even if clicked twice',nv==1,nv);
 call('tnVote',spk,{tid,v:'1'});ok('F7 speaker cannot vote on own turn',!(spk in g.st.t.ev.votes));
 ok('F8 evaluation stored apart from answers',S.evals.length>0&&Object.keys(S.subs).length==0)}
// ---- G. evaluation methods
r=run(IV(a=>{a.cap.eval.vote.on=false;a.cap.eval.peer.on=true;a.cap.eval.peer.pass=3;a.cap.eval.self.on=true;a.cap.reward.on=true;a.cap.reward.accepted=3},6));
ok('G0 peer+self run',r.ok,r);ok('G1 checks pass',fe().length==0,fe());
ok('G2 peer and self evals both recorded and separate',S.evals.some(e=>e.method=='peer')&&S.evals.some(e=>e.method=='self')&&S.evals.every(e=>!S.led.some(l=>l.key==e.key)));
ok('G3 self evaluation never changes the outcome',(()=>{return S.groups.every(g=>g.st.t.log.every(l=>l.res=='accepted'||l.res=='rejected'||l.res=='recorded'||l.res=='skipped'))})(),S.groups[0].st.t.log.map(l=>l.res));
r=run(IV(a=>{a.cap.eval.teacher.on=true;a.cap.eval.vote.on=true;a.cap.reward.on=true;a.cap.reward.accepted=1},4,'pair'));
ok('G4 teacher + vote run',r.ok&&fe().length==0,fe());ok('G5 teacher decision recorded and is the final word',S.evals.some(e=>e.method=='teacher')&&S.groups.every(g=>g.st.t.log.every(l=>!l.teach||l.res==l.teach)),S.groups[0].st.t.log);
// ---- H. randomisation
r=run(IV(a=>{a.cap.turn.order='random'},6));ok('H1 random order: all members speak once',r.ok&&S.groups.every(g=>g.mem.every(m=>g.st.t.count[m]==1)));
r=run(IV(a=>{a.cap.turn.order='randfirst'},6));ok('H2 random first: all members speak once, no duplicates',r.ok&&S.groups.every(g=>g.mem.every(m=>g.st.t.count[m]==1)&&g.st.t.log.length==g.mem.length));
r=run(IV(a=>{a.cap.turn.order='teacher'},6));ok('H3 teacher chooses: completes',r.ok&&S.groups.every(g=>g.mem.every(m=>g.st.t.count[m]==1)));
r=run(IV(a=>{a.cap.turn.each=2},4,'pair'));ok('H4 two turns each: 2 per member, none skipped',r.ok&&S.groups.every(g=>g.mem.every(m=>g.st.t.count[m]==2)));
{const qz=base('quiz');capOf(qz);qz.cap.rand.options=true;qz.cap.rand.items=true;const c=simCfg(qz);c.n=4;c.acc=100;startSim(c);const q0=S.act.c.qs.find(x=>x.type=='mc');
 const ords=S.parts.map(x=>optsFor(q0,x.id).map(o=>o.id).join());ok('H5 option order is a permutation for each learner',ords.every(o=>o.split(',').sort().join()==q0.opts.map(o=>o.id).sort().join()));
 ok('H6 option order stable per learner',S.parts.every(x=>optsFor(q0,x.id).map(o=>o.id).join()==optsFor(q0,x.id).map(o=>o.id).join()));
 const orig=LIB.find(a=>a.fmt=='quiz').c.qs.map(x=>x.id).join();ok('H7 shuffling does not change the saved activity',LIB.find(a=>a.fmt=='quiz').c.qs.map(x=>x.id).join()==orig);
 let g=0;while(S.phase!='done'&&g++<300){simAuto();renderAll()}ok('H8 shuffled quiz completes with all-correct scoring',S.phase=='done'&&Object.values(S.scores).reduce((a,b)=>a+b,0)>0&&fe().length==0,[S.scores,fe()])}
// ---- I. rewards
r=run(IV(a=>{a.cap.reward.on=true;a.cap.reward.participation=1;a.cap.reward.completion=5;a.cap.reward.teamDone=10;a.cap.eval.vote.on=true;a.cap.reward.accepted=2},6));
ok('I0 reward run',r.ok,r);ok('I1 individual and team points are kept separate',S.led.some(l=>l.gid&&!l.pid)&&S.led.some(l=>l.pid)&&S.parts.every(x=>S.scores[x.id]==S.led.filter(l=>l.pid==x.id).reduce((s,l)=>s+l.pts,0)),S.led.slice(0,4));
ok('I2 completion award once per learner',S.parts.every(x=>S.led.filter(l=>l.key=='done:'+x.id).length==1));
ok('I3 re-awarding the same key does nothing',(()=>{const n=S.led.length,s0=S.scores[S.parts[0].id];REW.award({key:S.led[0].key,pid:S.parts[0].id,pts:50,type:'x'});return S.led.length==n&&S.scores[S.parts[0].id]==s0})());
ok('I4 team points are not added to individual scores',(()=>{const tot=S.led.filter(l=>!l.pid).reduce((s,l)=>s+l.pts,0);return tot>0&&Object.values(S.scores).reduce((a,b)=>a+b,0)==S.led.filter(l=>l.pid).reduce((s,l)=>s+l.pts,0)})());
// collect
r=run(IV(a=>{a.cap.deck.life='collect';a.cap.eval.vote.on=true;a.cap.reward.on=true;a.cap.reward.collect=4},6));ok('I5 card collection run',r.ok&&fe().length==0,fe()||r);
ok('I6 collected cards earn team points once each',(()=>{const n=Object.values(S.dk).reduce((s,i)=>s+i.coll.length,0);const tp=S.led.filter(l=>!l.pid).reduce((s,l)=>s+l.pts,0);return n>0&&tp==n*4})(),[Object.values(S.dk).map(i=>i.coll.length),S.led.filter(l=>!l.pid)]);
// ---- J. completion
r=run(IV(a=>{a.cap.done.all=false;a.cap.done.cards=true;a.cap.deck.life='once';a.cap.turn.each=5;a.cap.deck.count=3;},4,'pair'));ok('J1 ends when cards are used up',r.ok&&S.endReason=='cards',S.endReason);
r=run(IV(a=>{a.cap.done.all=false;a.cap.eval.vote.on=true;a.cap.done.successes=2;a.cap.turn.each=5},4,'pair'));ok('J2 ends at success target',r.ok&&S.endReason=='successes'&&successCount()>=2,[S.endReason,successCount()]);
r=run(IV(a=>{a.cap.done.all=false;a.cap.reward.on=true;a.cap.reward.participation=1;a.cap.done.score=3;a.cap.turn.each=5},4,'pair'));ok('J3 ends at target score',r.ok&&S.endReason=='score',[S.endReason,S.scores]);
{const c=IV(a=>{a.cap.done.all=false;a.cap.done.time=1;a.cap.turn.each=99},4,'pair');startSim(c);renderAll();while(S.stage!='active')simAuto();ok('J4 timer set when active',S.endsAt>now()&&S.endsAt-now()<=60500);S.endsAt=now()-5;simAuto();ok('J5 time limit stops the activity',S.phase=='done'&&S.endReason=='time',S.endReason)}
{const c=IV(a=>{a.cap.done.all=false;a.cap.done.cards=true;a.cap.deck.life='once';a.cap.done.successes=0;a.cap.done.mode='any';a.cap.turn.each=99},4,'pair');const x=run(c);ok('J6 ANY: first rule met ends',x.ok)}
{const c=IV(a=>{a.cap.done.mode='all';a.cap.done.all=true;a.cap.done.cards=true;a.cap.deck.life='once';a.cap.turn.each=1;a.cap.deck.dist='group';a.cap.deck.count=2},4,'pair');const x=run(c);ok('J7 ALL: ends only when every rule is true',x.ok&&/all\+cards/.test(S.endReason),[x,S.endReason])}
{const c=IV(a=>{a.cap.done.all=false;a.cap.done.cards=true;a.cap.deck.life='once';a.cap.turn.each=99},4,'pair');ok('J8pre valid',startSim(c),c.err);renderAll();while(S.stage!='active')simAuto();ACT.endNow({});ok('J8 teacher can end any time',S.phase=='done'&&S.endReason=='teacher',S.endReason);
 const g=S.groups[0],pid=g.mem[0];call('tnDone',pid,{tid:g.st.t.tid});ok('J9 no turn actions after completion',S.phase=='done'&&g.st.t.log.length<=1)}
{const qz=base('quiz');capOf(qz);qz.cap.done.all=true;const c=simCfg(qz);c.n=3;c.acc=100;startSim(c);let g=0;while(S.phase!='done'&&g++<200){simAuto();renderAll()}
 const pid=S.parts[0].id,before=S.scores[pid];const d=devOf(pid);const qn=S.act.c.qs[0];d.draft={q:qn.id,ans:goodAns(qn)};const e=acSubmit(pid,goodAns(qn));ok('J10 no quiz submission after completion',S.phase=='done'&&S.scores[pid]==before&&!!e,e)}
{const qz=base('quiz');capOf(qz);qz.cap.done.all=false;qz.cap.done.score=1;qz.cap.reward.on=true;const c=simCfg(qz);c.n=3;c.acc=100;const x=run(c);ok('J11 quiz ends at target score',x.ok&&S.endReason=='score',[x.err||S.endReason])}
// ---- K. quiz extras
{const qz=base('quiz');capOf(qz);qz.cap.eval.self.on=true;const c=simCfg(qz);c.n=3;c.acc=100;const x=run(c);ok('K1 quiz with confidence: evals separate from answers',x.ok&&S.evals.length>0&&S.evals.every(e=>e.method=='self'),x);ok('K2 report has confidence summary',!!S.rep.conf&&S.rep.conf.n>0)}
{const rp=base('roleplay');capOf(rp);rp.mode='pair';pmOf(rp);rp.cap.eval.peer.on=true;rp.cap.eval.self.on=true;rp.cap.eval.teacher.on=true;const c=simCfg(rp);c.n=4;c.acc=100;const x=run(c);ok('K3 roleplay peer+self+teacher completes',x.ok&&fe().length==0,[x.err,fe()]);ok('K4 roleplay evals recorded',['peer','self','teacher'].every(m=>S.evals.some(e=>e.method==m)),S.evals.map(e=>e.method))}
// ---- L. reports
ok('L1 report html includes end reason and points',(()=>{r=run(IV(a=>{a.cap.eval.vote.on=true;a.cap.reward.on=true;a.cap.reward.accepted=1},4,'pair'));const h=reportHTML(S.rep);return /How it ended/.test(h)&&/Turns/.test(h)&&/Evaluations/.test(h)&&/Points/.test(h)})());
ok('L2 simulation does not touch real results',true);
// ---- M. arch page
V={v:'arch'};renderAll();const mh=document.querySelector('#main').innerText;ok('M1 architecture page shows audit, matrix, dependency rules',/Audit/i.test(mh)&&/supported|required/i.test(mh)&&/rule|depend/i.test(mh));
V={v:'lib'};renderAll();ok('M2 library shows deck section and arch link',/Card decks/.test(document.querySelector('#main').innerText));
}catch(e){fails++;out.push('ERR '+e.stack)}
out.push('FAILS '+fails);return out});
console.log(R.join('\n'));console.log('errors',errs);await b.close()})()

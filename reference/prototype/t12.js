const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const R=await p.evaluate(()=>{const out=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;out.push((c?'PASS ':'FAIL ')+n+(c?'':' '+(x||'')))};
 try{
 const Ns=[2,5,12];let ci=0;const resN=RES.length;
 const acts=LIB.filter(a=>!a.ex||true);
 const seen=new Set();const list=[];
 LIB.forEach(a=>{const k=pmKey(a)+'|'+(a.fmt=='board'?a.c.type:'');if(seen.has(k))return;seen.add(k);list.push(a)});
 list.forEach(a=>{PM_SUP[pmKey(a)].forEach(mode=>['teacher','learner'].forEach(ctl=>{
  const c=simCfg(a);c.n=Ns[ci++%3];c.acc=100;c.act.mode=mode;pmOf(c.act);c.ctl=ctl;
  const name=`${a.fam}/${a.fmt}${a.fmt=='board'?':'+a.c.type:''} ${mode} ctl=${ctl} N=${c.n}`;
  const before=SIMRES.length;
  if(!startSim(c)){ok(name+' start',false,c.err);return}
  renderAll();
  let g=0;while(S.phase!='done'&&g++<700){simAuto();renderAll()}
  const r=S.rep;
  ok(name+' finished',S.phase=='done'&&r&&r.sim,'phase '+S.phase);
  if(!r)return;
  ok(name+' sim saved apart',SIMRES.length==before+1&&RES.length==resN);
  ok(name+' learners='+c.n,r.learners.length==c.n);
  ok(name+' all complete',r.completion.pct==100,r.completion.pct+'% '+JSON.stringify(r.learners.filter(x=>!x.done).map(x=>x.name+':'+x.progress)));
  ok(name+' checks',r.checks.every(x=>x.ok),JSON.stringify(r.checks.filter(x=>!x.ok)));
  if(mode=='pair'||mode=='group')ok(name+' groups',r.groups.length>=1&&r.learners.every(x=>x.group!='—'));
  ok(name+' html labelled',/SIMULATED REPORT/.test(reportHTML(r)));
 }))});
 // incorrect / incomplete
 let c=simCfg(LIB.find(a=>a.fam=='ac'));c.n=4;startSim(c);renderAll();simNext();renderAll();botAll('bad');
 ok('wrong answers score 0',S.parts.every(p=>(S.scores[p.id]||0)==0)&&S.parts.every(p=>acCorrect(p.id)==0));
 simNext();simNext();
 c=simCfg(LIB.find(a=>a.fmt=='infogap'));c.act.mode='pair';c.n=4;c.ctl='teacher';c.act.pre.inst.on=false;startSim(c);renderAll();simNext();renderAll();botAll('some');
 ok('some incomplete (not all done)',S.parts.some(p=>!isDone(p.id))&&S.parts.some(p=>isDone(p.id)));
 endSession();ok('incomplete report <100%',S.rep.completion.pct<100&&S.rep.completion.pct>0);
 // pause/resume shifts deadline
 c=simCfg(LIB.find(a=>a.fam=='ac'));c.n=3;c.act.pre.inst.on=false;c.act.set.mode='timed';c.act.set.timer=30;startSim(c);simNext();renderAll();const dl=S.qDl;ACT.simPause({},null);const pa=S.pausedAt;S.pausedAt=pa-5000;ACT.simPause({},null);ok('resume shifts deadline',S.qDl>=dl+4900&&!S.paused);
 // restart
 const oldCode=S.code;ACT.simRestart({},null);ok('restart new session',S.code!=oldCode&&S.sim&&S.phase=='lobby');
 // sim never in RES
 ok('RES untouched',RES.length==resN);
 }catch(e){fails++;out.push('EXC '+e.stack.split('\n').slice(0,3).join(' | '))}
 out.push('FAILS '+fails);return out});
console.log(R.filter(x=>!/^PASS/.test(x)).join('\n'));console.log('passed',R.filter(x=>/^PASS/.test(x)).length);console.log('errors',errs);await b.close()})()

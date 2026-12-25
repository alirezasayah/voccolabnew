const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');
const R=await p.evaluate(()=>{const out=[];try{const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);
 LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});
 const find=f=>LIB.find(a=>a.fmt==f&&!a.ex)||LIB.find(a=>a.fmt==f);
 const start=(a,mode,n,pmset)=>{const c=clone(a);c.mode=mode;if(pmset)Object.assign(c.pm=pmOf(c),pmset);pmOf(c);mkSession(c,null,true);DEV=[];for(let i=0;i<n;i++){const d=addDev();d.pid=joinPart('L'+(i+1),true)}return c};
 // interview pair, 5 learners -> 2 groups, leftover joins last
 let a=start(find('interview'),'pair',5);startSession();
 ok('pair n=5 -> 2 groups (2+3)',S.groups.length==2&&S.groups[1].mem.length==3);
 ok('pair all assigned',S.parts.every(x=>grp(x.id)));
 // group by size 3, n=7 -> 3 groups
 a=start(find('infogap'),'group',7,{});S.act.pm.group.size=3;S.plan=null;startSession();
 ok('group size3 n=7 -> 3+4',S.groups.length==2&&S.groups.reduce((s,g)=>s+g.mem.length,0)==7);
 // group by count
 a=start(find('roleplay'),'group',8);S.act.pm.group.by='count';S.act.pm.group.count=2;S.plan=null;startSession();
 ok('group count2 n=8 -> 2 groups of 4',S.groups.length==2&&S.groups.every(g=>g.mem.length==4));
 // manual
 a=start(find('infogap'),'pair',4);S.act.pm.pair.assign='manual';S.manual={};S.parts.forEach((x,i)=>S.manual[x.id]=i<2?2:1);S.plan=null;startSession();
 ok('manual pairs respected',S.groups.length==2&&S.groups[0].mem.includes(S.parts[2].id)&&S.groups[1].mem.includes(S.parts[0].id));
 // partner real name in instruction card
 const ph=withS(S,()=>tok('You will work with {partner}.',S.parts[0].id));
 ok('partner token uses real name',/L2/.test(ph));
 // questionnaire modes
 const q=find('questionnaire');
 start(q,'solo',3);startSession();ok('qn solo need=1 pool=self',qnNeed(S.parts[0].id)==1&&qnPool(S.parts[0].id)[0].id==S.parts[0].id);
 start(q,'pair',4);startSession();ok('qn pair pool=partner',qnPool(S.parts[0].id).length==1&&grp(S.parts[0].id).mem.includes(qnPool(S.parts[0].id)[0].id));
 start(q,'group',6);S.act.pm.group.size=3;S.plan=null;startSession();ok('qn group pool=2 mates',qnPool(S.parts[0].id).length==2);
 start(q,'class',5);startSession();ok('qn class pool=4',qnPool(S.parts[0].id).length==4);
 // AC solo / class
 const qz=find('quiz')||LIB.find(x=>x.fam=='ac');
 start(qz,'class',4,{});S.act.pm.class.pick='teacher';startSession();
 ok('ac class forced timed',S.act.set.mode=='timed');
 const q0=S.act.c.qs[0];S.spot=S.parts[1].id;
 ok('non-spot blocked',acSubmit(S.parts[0].id,q0.type=='mc'?q0.correct[0]:'x')!==null);
 start(qz,'class',4,{});S.act.pm.class.pick='all';S.act.pm.class.scoring=false;startSession();
 const qq=S.act.c.qs[0];S.parts.forEach(x=>acSubmit(x.id,qq.type=='mc'?qq.correct[0]:qq.type=='tf'?qq.tf:'x'));
 ok('class no scoring: all 0 pts',S.parts.every(x=>!S.scores[x.id]));
 ok('class closes when all answered',S.qState!='open');
 // mode switch preserves settings
 const c2=clone(find('questionnaire'));pmOf(c2);c2.pm.group.size=5;c2.mode='group';c2.mode='pair';c2.mode='group';ok('settings kept on mode switch',pmOf(c2).group.size==5);
 // unsupported
 const c3=clone(qz);c3.mode='pair';pmOf(c3);ok('unsupported mode falls back',c3.mode=='solo');
 // cards
 const c4=clone(find('infogap'));preOf(c4);pmOf(c4);c4.pre.inst.cards=defCards(c4);const n0=instCards(c4).length;ok('cards + partner card',instCards(c4).some(c=>c.id=='mp'));
 c4.pre.inst.cards.push({id:'z',title:'T',text:'a\nb',img:'data:image/png;base64,AAAA',pos:'bg'});
 ok('bg card renders',/bgc/.test(cardHTML(c4,c4.pre.inst.cards[n0-1+0>=0?c4.pre.inst.cards.length-1:0],null,1)));
 }catch(e){out.push('EXC '+e.stack.split('\n').slice(0,4).join(' | '))}return out});
console.log(R.join('\n'));console.log('errors',errs);await b.close()})()

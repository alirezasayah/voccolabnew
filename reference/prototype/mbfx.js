// shared fixtures (executed in page): builds activities for each format
window.MBX={
 txt:(t)=>({t,img:''}),
 img:(t)=>({t:t||'',img:'data:image/gif;base64,R0lGODlhAQABAIAAAAUEBAAAACwAAAAAAQABAAACAkQBADs='}),
 mk(fmt,n){const a=newAct('ex',fmt);a.title='T '+fmt;a.instr='Do the task.';a.status='ready';const w=k=>({id:uid('p'),a:{t:'a'+k,img:''},b:{t:'b'+k,img:''}});
  if(fmt=='mpairs'){a.c.pairs=Array.from({length:n||4},(_,i)=>w(i));a.c.pairs[1].b=MBX.img();a.c.pairs[2].a=MBX.img()}
  if(fmt=='domino')a.c.cards=Array.from({length:n||4},(_,i)=>w(i));
  if(fmt=='memory'){a.c.pairs=Array.from({length:n||4},(_,i)=>w(i));a.c.pairs[0].b=MBX.img()}
  if(fmt=='sbuild'){const S_=['She goes to school every day.','We are late again today.','They play football on Sunday.'];a.c.items=S_.slice(0,n||2).map(t=>({id:uid('s'),text:t,chunks:splitS(t).join(' | '),custom:false}))}
  if(fmt=='sortit'){a.c.cats=[{id:uid('c'),name:'Fruits',items:Array.from({length:n||3},(_,i)=>({id:uid('i'),t:'f'+i,img:''}))},{id:uid('c'),name:'Veg',items:Array.from({length:n||3},(_,i)=>({id:uid('i'),t:'v'+i,img:''}))}];a.c.cats[1].items[0]=MBX.img('v0');a.c.cats[1].items[0].id=uid('i')}
  return a}};

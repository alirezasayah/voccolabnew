const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const html=require('fs').readFileSync('class-contest.html','utf8');
await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');await p.evaluate(()=>{LIB.forEach(a=>{preOf(a);a.pre.inst.on=false});renderAll()});
const R=await p.evaluate(()=>{
 const T=(g,sp)=>{const r=matchAns(g,sp);return (r.ok?'Y ':'N ')+r.method};
 const time={key:'07:45'},ny={key:'New York'};
 return {
  '07:45':T('07:45',time),'7:45':T('7:45',time),'745':T('745',time),'0745':T('0745',time),'07:30':T('07:30',time),'7:45 pm':T('7:45 pm',time),
  'lisbon':T('lisbon',{key:'Lisbon'}),'NEW YORK':T('NEW YORK',ny),'New  York':T('New  York',ny),'New York.':T('New York.',ny),'New York. strict':T('New York.',{key:'New York',pt:false}),'New Jersey':T('New Jersey',ny),
  'Monday.':T('Monday',{key:'Monday.'}),'745 as text':T('745',{key:'07:45',at:'text'}),
  'alt 745':T('745',{key:'07:45',at:'text',alts:['745']}),'empty':T('  ',ny),
  '1500':T('1500',{key:'1,500',at:'number'}),'1 500':T('1 500',{key:'1,500',at:'number'}),'1.500':T('1.500',{key:'1,500',at:'number'}),'1.5 vs 1500':T('1.5',{key:'1,500',at:'number'}),
  'key1500 given 1.500':T('1.500',{key:'1500',at:'number'}),
  'date':T('12/05',{key:'Monday, 12 May',at:'date'}),'date2':T('May 12th',{key:'Monday, 12 May',at:'date'}),'date wrong':T('13 May',{key:'Monday, 12 May',at:'date'}),
  'neg':T('5',{key:'-5'}),
  'sc':JSON.stringify(gradeD({type:'sc',blanks:[{acc:'goes|go'}],cs:false},['Go']))}});
console.log(JSON.stringify(R,null,1));
// UI: info gap with feedback
await p.locator('.it',{hasText:'Plan the weekend'}).locator('[data-a=tryAct]').click();
const A=p.locator('.ph').nth(0);await A.locator('[data-a=go]').click();
await A.locator('input[data-ws]').nth(0).fill('Friday');await A.locator('input[data-ws]').nth(1).fill('wrong');
await A.locator('[data-a=igCheck]').click();await p.screenshot({path:'v1.png'});
console.log('errors',errs);await b.close()})()

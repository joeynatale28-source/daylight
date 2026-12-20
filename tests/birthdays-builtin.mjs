/** Built-in birthdays: computed from the profile birthday for every year after birth, both directions, no calendar, not stored, not removable. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const app=await launch({width:1440,height:900,theme:'light'});const page=app.page;
try{
 await app.load();await sleep(500);
 await page.evaluate(()=>{state.birthday='2014-03-28';state.profileName='Joey Natale';state.events=state.events.filter(e=>!e.birthday);renderAll()});
 const t=await page.evaluate(()=>{const f=y=>daylightBirthdaysForYear(y).map(e=>e.title+'|'+e.start.getFullYear()+'-'+(e.start.getMonth()+1)+'-'+e.start.getDate());return{y2014:f(2014),y2015:f(2015),y2026:f(2026),y2027:f(2027),y2100:f(2100),y1999:f(1999),cals:state.calendars.map(c=>c.id),stored:state.events.filter(e=>e.birthday).length}});
 check(t.y2014.length===0&&t.y1999.length===0,'nothing before the first birthday',t);
 check(t.y2015[0]==="Joey's 1st Birthday|2015-3-28",'2015 is the 1st',t.y2015);
 check(t.y2026[0]==="Joey's 12th Birthday|2026-3-28",'2026 is the 12th',t.y2026);
 check(t.y2027[0]==="Joey's 13th Birthday|2027-3-28",'2027 is the 13th',t.y2027);
 check(t.y2100[0]==="Joey's 86th Birthday|2100-3-28",'2100 is the 86th (no end)',t.y2100);
 check(!t.cals.includes('birthdays')&&t.stored===0,'no birthday calendar and nothing stored',t);
 // in the real month view of March 2027, and again in March 2060
 for(const [y,title] of [[2027,"Joey's 13th Birthday"],[2060,"Joey's 46th Birthday"],[2015,"Joey's 1st Birthday"]]){
  await page.evaluate(y=>{state.cursor=new Date(y,2,1);state.selected=new Date(y,2,1);state.view='month';renderAll()},y);await sleep(500);
  const seen=await page.evaluate(t=>[...document.querySelectorAll('.month-chip,.chip,[class*=chip]')].some(c=>c.textContent.includes(t)),title);
  check(seen,'month view shows '+title+' ('+y+')');
 }
 // read-only popover, no delete/edit
 await page.evaluate(()=>{state.cursor=new Date(2027,2,1);state.view='month';renderAll()});await sleep(500);
 await page.evaluate(()=>{const c=[...document.querySelectorAll('[class*=chip]')].find(c=>c.textContent.includes('13th Birthday'));c.click()});await sleep(500);
 const pop=await page.evaluate(()=>{const p=document.querySelector('.popover');return p?{txt:p.innerText.slice(0,400),del:!!p.querySelector('[aria-label*=elete],[title*=elete]')}:null});
 check(pop&&/can.t be edited or deleted/.test(pop.txt)&&!pop.del,'popover is read-only with no delete',pop);
 // clearing the saved events (what a purge does) never removes them; only the profile birthday drives them
 await page.evaluate(()=>{state.events=[];state.calendars=state.calendars.filter(c=>c.id==='holidays')});
 check(await page.evaluate(()=>daylightBirthdaysForYear(2030).length===1),'still there with no calendars and no events');
 // moving the birthday moves every year; a leap day lands on Feb 28 in common years
 await page.evaluate(()=>{state.birthday='2012-02-29'});
 const lp=await page.evaluate(()=>[2025,2028].map(y=>{const e=daylightBirthdaysForYear(y)[0];return e.start.getMonth()+1+'-'+e.start.getDate()}));
 check(lp[0]==='2-28'&&lp[1]==='2-29','leap-day birthday: Feb 28 in 2025, Feb 29 in 2028',lp);
}finally{await app.close()}
console.log(bad?'BIRTHDAYS FAILED '+bad:'BIRTHDAYS OK');process.exit(bad?1:0);

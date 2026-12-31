/** Birthdays are real, deletable events in a real "Birthdays" calendar, seeded once per birthday + first name. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const app=await launch({width:1440,height:900,theme:'light'});const page=app.page;
try{
 await app.load();await sleep(500);
 const d=await page.evaluate(()=>({names:seedCalendars().map(c=>c.name)}));
 check(['Personal','Work','Birthdays'].every(n=>d.names.includes(n)),'default calendars include Personal, Work, Birthdays',d);
 await page.evaluate(()=>{state.calendars=state.calendars.filter(c=>c.id!=='birthdays');state.events=state.events.filter(e=>!e.birthday);state.birthday='2014-03-28';state.profileName='Joey Natale';state.birthdaySeed='';daylightSyncBirthday();renderAll()});
 const t=await page.evaluate(()=>{const b=state.calendars.find(c=>c.name==='Birthdays');const ev=state.events.filter(e=>e.birthday);const yr=y=>(ev.find(e=>e.start.getFullYear()===y)||{}).title;
  return{cal:!!b,n:ev.length,allIn:ev.every(e=>e.cal===b.id&&e.allDay),y2015:yr(2015),y2026:yr(2026),y2027:yr(2027),ids:new Set(ev.map(e=>e.id)).size,seed:state.birthdaySeed}});
 check(t.cal&&t.n===22,'Birthdays calendar with 22 events (2015-2036)',t);
 check(t.allIn&&t.ids===22,'all on the Birthdays calendar, unique ids',t);
 check(t.y2015==="Joey's 1st Birthday"&&t.y2026==="Joey's 12th Birthday"&&t.y2027==="Joey's 13th Birthday",'titles carry the age',t);
 // seeded once: deleting one event sticks across a re-sync
 await page.evaluate(()=>{state.events=state.events.filter(e=>!(e.birthday&&e.start.getFullYear()===2027));daylightSyncBirthday()});
 check(await page.evaluate(()=>state.events.filter(e=>e.birthday).length)===21,'a deleted birthday stays deleted');
 // deleting the whole calendar sticks too
 await page.evaluate(()=>{state.calendars=state.calendars.filter(c=>c.name!=='Birthdays');state.events=state.events.filter(e=>!e.birthday);daylightSyncBirthday()});
 check(await page.evaluate(()=>!state.calendars.some(c=>c.name==='Birthdays')&&!state.events.some(e=>e.birthday)),'a deleted calendar is not recreated');
 // changing the birthday seeds again; shows in the real month view and can be deleted in the UI
 await page.evaluate(()=>{state.birthday='2014-03-29';daylightSyncBirthday();state.cursor=new Date(2027,2,1);state.selected=new Date(2027,2,1);state.view='month';renderAll()});await sleep(500);
 check(await page.evaluate(()=>!!state.calendars.find(c=>c.name==='Birthdays')&&state.events.filter(e=>e.birthday).length===22),'new birthday seeds the calendar again');
 const seen=await page.evaluate(()=>[...document.querySelectorAll('[class*=chip]')].some(c=>c.textContent.includes('13th Birthday')));
 check(seen,'month view shows the 13th birthday');
 await page.evaluate(()=>{[...document.querySelectorAll('[class*=chip]')].find(c=>c.textContent.includes('13th Birthday')).click()});await sleep(500);
 const pop=await page.evaluate(()=>{const p=document.querySelector('.popover');if(p)p.querySelector('[data-act=more]')?.click();return p?{del:[...document.querySelectorAll('.menu .menu-item')].some(b=>/^Delete/.test(b.textContent.trim())),ro:/Built in/.test(p.innerText)}:null});
 check(pop&&pop.del&&!pop.ro,'popover offers delete and is not read-only',pop);
 // clearing the birthday removes the seeded events
 await page.evaluate(()=>{state.birthday='';daylightSyncBirthday()});
 check(await page.evaluate(()=>!state.events.some(e=>e.birthday)),'clearing the birthday removes them');
}finally{await app.close()}
console.log(bad?'BIRTHDAYS FAILED '+bad:'BIRTHDAYS OK');process.exit(bad?1:0);

/** The delete-calendar confirmation shows the REAL number of events on that calendar (empty = 0, one = singular). */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const app=await launch({width:1440,height:900,theme:'light'});const page=app.page;
try{
 await app.load();await sleep(500);
 await page.evaluate(()=>{state.birthday='2014-03-28';state.profileName='Joey Natale';if(window.daylightSyncBirthday)daylightSyncBirthday();
  state.calendars.push({id:'zz-empty',name:'ZZ Empty',color:'blue',hidden:false,subscribed:false,shared:false},{id:'zz-one',name:'ZZ One',color:'green',hidden:false,subscribed:false,shared:false});
  state.events.push({id:90001,title:'solo',cal:'zz-one',start:new Date(2026,11,21,9),end:new Date(2026,11,21,10),allDay:false,loc:'',desc:'',repeat:null,reminder:null,declined:false});renderAll()});
 const cals=await page.evaluate(()=>state.calendars.filter(c=>!c.subscribed&&!c.builtin).map(c=>({id:c.id,name:c.name,n:state.events.filter(e=>e.cal===c.id&&!e.recurrenceId).length})));
 for(const c of cals){
  await page.evaluate(id=>confirmDeleteCalendar(state.calendars.find(x=>x.id===id)),c.id);await sleep(300);
  const t=await page.evaluate(()=>document.querySelector('.dl-delcal-body').innerText);
  const want=c.n===0?'has 0 events':c.n===1?'has 1 event, and it is':`has ${c.n} events`;
  check(t.replace(/\s+/g,' ').includes(want),`${c.name}: dialog says "${want}"`,t);
  await page.evaluate(()=>document.querySelector('.dl-delcal [data-cancel]').click());await sleep(300);
 }
 check(new Set(cals.map(c=>c.n)).size>=3,'the calendars tested have different counts',cals.map(c=>c.n));
}finally{await app.close()}
console.log(bad?'DELETE COUNT FAILED '+bad:'DELETE COUNT OK');process.exit(bad?1:0);

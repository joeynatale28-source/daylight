/* Export .ics is built in the browser: every calendar (incl. US Holidays) downloads a real .ics that contains its events. */
import {launch,busyPayload} from './harness.mjs';
const app=await launch({theme:'light',width:1440,height:900,payload:busyPayload()});await app.load();const p=app.page;
let fails=0;const check=(ok,msg,x)=>{console.log((ok?'PASS ':'FAIL ')+msg+(ok?'':' '+JSON.stringify(x)));if(!ok)fails++};
await p.evaluate(()=>{window.__dl=[];const o=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>window.__dl.push(t));return o.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__names=(window.__names||[]).concat(this.download)};});
const cals=await p.evaluate(()=>state.calendars.map(c=>({id:c.id,name:c.name,n:state.events.filter(e=>e.cal===c.id).length})));
for(const c of cals){
  await p.evaluate(id=>{window.__dl.length=0;window.daylightExportCalendar(state.calendars.find(x=>x.id===id))},c.id);
  await new Promise(r=>setTimeout(r,300));
  const txt=await p.evaluate(()=>window.__dl[window.__dl.length-1]||'');
  const vevents=(txt.match(/BEGIN:VEVENT/g)||[]).length,ends=(txt.match(/END:VEVENT/g)||[]).length;
  const expected=c.id==='holidays'?await p.evaluate(()=>daylightHolidaysForYear(new Date().getFullYear()).length):c.n;
  check(txt.startsWith('BEGIN:VCALENDAR')&&txt.trimEnd().endsWith('END:VCALENDAR'),c.name+': valid calendar wrapper',txt.slice(0,40));
  check(vevents===ends&&vevents===expected,c.name+': '+vevents+' events (expected '+expected+')',{vevents,expected});
  check(!/DTSTART[^\r\n]*NaN/.test(txt),c.name+': no invalid dates');
  if(c.id==='holidays'){check(/SUMMARY:Christmas Day/.test(txt)&&/DTSTART;VALUE=DATE:20261225/.test(txt),'US Holidays contains Christmas Day on 20261225');check(/SUMMARY:New Year's Day/.test(txt),"US Holidays contains New Year's Day")}
  else if(c.n){const t=await p.evaluate(id=>state.events.find(e=>e.cal===id).title,c.id);check(txt.includes('SUMMARY:'+t.replace(/,/g,'\\,').replace(/;/g,'\\;')),c.name+': contains event "'+t+'"')}
  check(txt.split('\r\n').every(l=>l.length<=75),c.name+': lines folded to 75');
}
const rep=await p.evaluate(()=>{const e=state.events.find(x=>x.repeat&&!x.recurrenceId);if(!e)return null;const c=state.calendars.find(x=>x.id===e.cal);return {title:e.title,txt:daylightBuildIcs(c).text}});
if(rep)check(/RRULE:FREQ=/.test(rep.txt),'repeating event "'+rep.title+'" exports an RRULE');
await app.close();
console.log(fails?'ICS EXPORT FAILED':'ICS EXPORT OK');process.exit(fails?1:0);

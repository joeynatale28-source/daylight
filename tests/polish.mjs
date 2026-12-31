/** The Dec 31 polish, on the real page: header switcher, today's colour, school days, custom repeats, typed times, quick add, read-only calendars. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x).slice(0,500)))};
const T0=new Date();const at=(d,h,m=0)=>new Date(T0.getFullYear(),T0.getMonth(),T0.getDate()+d,h,m).toISOString();
const ev=(id,title,s,e,o={})=>({id,uid:'daylight-'+id,cal:'a',title,start:s,end:e,allDay:false,loc:'',desc:'',repeat:null,reminder:null,declined:false,...o});
const payload={version:1,settings:{weekStart:0,defaultDuration:60},tasks:[],
 calendars:[{id:'a',name:'School',color:'green',hidden:false},{id:'b',name:'Swim',color:'blue',hidden:false},{id:'holidays',name:'US Holidays',color:'red',hidden:false,subscribed:true,builtin:true}],
 events:[ev(1,'Algebra',at(0,9),at(0,10),{desc:'Day 1 · Period 1',loc:'Rm 1'}),ev(2,'English',at(0,10),at(0,11),{desc:'Day 1 · Period 2'}),ev(3,'Lunch club',at(0,12),at(0,13))]};
const app=await launch({theme:'light',width:1440,height:743,payload});const {page}=app;
const days=(id,a,b)=>page.evaluate((id,a,b)=>{const t=sod(new Date());return occsInRange(addDays(t,a),addDays(t,b)).filter(o=>o.ev.id===id).map(o=>o.start.getDay()+'@'+Math.round((sod(o.start)-t)/864e5))},id,a,b);
const menu=async label=>{await sleep(250);await page.evaluate(l=>[...document.querySelectorAll('.menu .menu-item')].find(b=>b.textContent.trim()===l).click(),label);await sleep(250)};
const type=async(sel,text)=>{await page.click(sel);await page.keyboard.type(text);await page.keyboard.press('Enter');await sleep(80)};
const form=()=>page.evaluate(()=>({s:document.querySelector('#efSTime').value,e:document.querySelector('#efETime').value,len:document.querySelector('#efLength').textContent,rep:document.querySelector('#efRepeat span').textContent}));
const save=async()=>{await page.click('.event-form-dialog [data-save]');await sleep(500)};
try{
 await app.load();await sleep(500);await page.evaluate(()=>{setView('month')});await sleep(400);
 // header: one switcher, four views, keys still work
 const names=async()=>page.evaluate(()=>[...document.querySelectorAll('.view-opt')].map(b=>b.textContent+(b.getAttribute('aria-selected')==='true'?'*':'')).join());
 check(await names()==='Month*,Week,Day,Agenda','header shows Month, Week, Day, Agenda with the current one marked',await names());
 for(const [k,v] of [['w','week'],['d','day'],['a','agenda'],['m','month']]){await page.keyboard.press(k);await sleep(250);check(await page.evaluate(()=>state.view)===v,'key '+k.toUpperCase()+' opens '+v)}
 await page.click('.view-opt[data-view=week]');await sleep(300);
 const wk=await page.evaluate(()=>{const t=document.querySelector('#tbMonth');return {fits:t.scrollWidth<=t.clientWidth+1,text:t.textContent,hatch:[...document.querySelectorAll('.tg-col')].some(c=>/gradient/.test(getComputedStyle(c).backgroundImage)),today:document.querySelectorAll('.tg-col.today').length}});
 check(wk.fits&&/\d{4}$/.test(wk.text)&&!wk.hatch&&wk.today===1,'Week: the whole date range shows, no hatching, one today column',wk);
 // today is ink on paper, whatever the accent
 const ink=await page.evaluate(()=>{const c=(s,p)=>getComputedStyle(document.querySelector(s))[p],i=getComputedStyle(document.body).color;return {ink:i,week:c('.tg-day-head.today .dnum','backgroundColor'),mini:c('.mini-day.today .num','backgroundColor'),accent:getComputedStyle(document.documentElement).getPropertyValue('--accent')}});
 check(ink.week===ink.ink&&ink.mini===ink.ink,'today is the text colour, not the accent',ink);
 // a school day is one chip in Month and every period elsewhere
 await page.evaluate(()=>setView('month'));await sleep(350);
 const chips=await page.evaluate(()=>[...document.querySelectorAll('.day-cell[data-today="1"] .chip .chip-title')].map(n=>n.textContent));
 check(chips.filter(c=>c==='School, Day 1').length===1&&chips.includes('Lunch club')&&!chips.some(c=>/Algebra|English/.test(c)),'Month groups the periods of a school day and leaves the rest alone',chips);
 await page.evaluate(()=>[...document.querySelectorAll('.day-cell[data-today="1"] .chip')].find(c=>/^School,/.test(c.textContent)).click());await sleep(400);
 check(await page.evaluate(()=>state.view==='day'&&document.querySelectorAll('.ev-card').length===3),'the school chip opens the day with every period');
 check(await page.evaluate(()=>/Rm 1/.test(document.querySelector('.ev-card').textContent)),'Day shows the place');
 // typed times: any minute, length kept, past midnight
 await page.evaluate(()=>openEventForm(null,Object.assign(new Date(),{slotMinutes:540})));await sleep(350);
 let f=await form();check(f.s==='9:00 AM'&&f.e==='10:00 AM'&&f.len==='1 hr','a new event lasts as long as Settings says',f);
 await type('#efSTime','6:47p');f=await form();check(f.s==='6:47 PM'&&f.e==='7:47 PM','6:47p is taken as typed and the end moves with it',f);
 await type('#efETime','8:02 pm');f=await form();check(f.e==='8:02 PM'&&f.len==='1 hr 15 min','the end can be any minute too',f);
 await type('#efSTime','banana');f=await form();check(f.s==='6:47 PM','something that is not a time puts the old one back',f);
 await type('#efETime','12:30am');f=await form();check(f.len==='next day · 5 hr 43 min','an end before the start is the next day',f);
 await type('#efETime','8pm');
 const fit=await page.evaluate(()=>{const d=document.querySelector('.event-form-dialog'),b=d.querySelector('.dialog-body'),r=d.getBoundingClientRect(),ft=d.querySelector('.dialog-foot').getBoundingClientRect(),n=d.querySelector('#efDesc').getBoundingClientRect();return {in:r.top>=0&&r.bottom<=innerHeight,noScroll:b.scrollHeight<=b.clientHeight+1,clear:n.bottom<=ft.top,labels:[...d.querySelectorAll('input:not([type=checkbox]),textarea')].every(i=>i.labels.length||i.getAttribute('aria-label'))}});
 check(fit.in&&fit.noScroll&&fit.clear&&fit.labels,'the form fits 743px, its footer covers nothing and every field has a label',fit);
 // read-only calendars are shown but can't be chosen
 await page.click('#efCal');await sleep(300);
 const cm=await page.evaluate(()=>{const o=[...document.querySelectorAll('.menu .menu-item.is-off')];o[0]&&o[0].click();return {off:o.map(b=>b.textContent.trim()),open:!!document.querySelector('.menu'),cal:document.querySelector('#efCal span').textContent}});
 check(cm.off.length===1&&/US HolidaysSubscribed/.test(cm.off[0])&&cm.open,'US Holidays is listed as subscribed and does nothing when clicked',cm);
 await page.keyboard.press('Escape');await sleep(200);
 // custom repeat: Mon, Tue, Thu, 4 times
 await page.type('#efTitle','Practice');
 await page.click('#efRepeat');await menu('Custom…');
 await page.evaluate(()=>{const b=[...document.querySelectorAll('.rp-days button')],want=['Monday','Tuesday','Thursday'];b.filter(x=>want.includes(x.getAttribute('aria-label'))&&!x.classList.contains('on')).forEach(x=>x.click());b.filter(x=>!want.includes(x.getAttribute('aria-label'))&&x.classList.contains('on')).forEach(x=>x.click())});
 await page.click('#rpCount',{clickCount:3});await page.keyboard.type('4');await sleep(100);
 const sum=await page.evaluate(()=>document.querySelector('.rp-sum').textContent);check(sum==='Every Mon, Tue and Thu, 4 times','the dialog says what it will do',sum);
 await page.evaluate(()=>document.querySelector('.dl-repeat [data-ok]').click());await sleep(300);await save();
 const p=await page.evaluate(()=>{const e=state.events.find(x=>x.title==='Practice');return e&&{id:e.id,repeat:e.repeat,rrule:e.rrule,cal:e.cal}});
 let d=await days(p.id,-1,40);
 check(p.repeat==='weekly'&&/BYDAY=MO,TU,TH/.test(p.rrule)&&/COUNT=4/.test(p.rrule)&&d.length===4&&d.every(x=>'124'.includes(x[0])),'it repeats on exactly those days, four times',{p,d});
 // delete one occurrence and the ones after it
 const split=await page.evaluate(id=>{const e=state.events.find(x=>x.id===id),t=sod(new Date()),o=occsInRange(t,addDays(t,40)).filter(o=>o.ev===e);const cut=endSeriesBefore(e,o[2].start);const left=occsInRange(t,addDays(t,40)).filter(o=>o.ev===e).length;const r=daylightParse.rule({rrule:cut.rule,repeat:'weekly'});cut.undo();return {left,rest:r.count,back:occsInRange(t,addDays(t,40)).filter(o=>o.ev===e).length}},p.id);
 check(split.left===2&&split.rest===2&&split.back===4,'"this and following" leaves two, passes on two, and undo restores all four',split);
 // saved payload keeps the rule
 check(await page.evaluate(()=>{const e=state.events.find(x=>x.title==='Practice');openEventForm(e);const t=document.querySelector('#efRepeat span').textContent;document.querySelector('.event-form-dialog [data-x]').click();return t})==='Every Mon, Tue and Thu','Edit shows the custom repeat');
 await sleep(400);await page.evaluate(()=>document.querySelectorAll('.backdrop').forEach(b=>b.remove()));
 // quick add
 const n=await page.evaluate(()=>state.events.length);
 await page.evaluate(()=>openSearch());await sleep(300);await page.keyboard.type('dentist tue 8am');await sleep(300);
 const q=await page.evaluate(()=>{const c=document.querySelector('.pal-quick.is-first');return c&&{t:c.querySelector('.pq-title').textContent,parts:[...c.querySelectorAll('.pq-parts>span')].map(x=>x.textContent)}});
 check(q&&q.t==='Dentist'&&/^Tue, /.test(q.parts[0])&&q.parts[1]==='8:00 – 9:00 AM','"dentist tue 8am" previews Dentist, Tuesday, 8 to 9',q);
 await page.keyboard.press('Enter');await sleep(400);
 check(await page.evaluate(()=>{const e=state.events.at(-1);return e.title==='Dentist'&&e.start.getDay()===2&&e.start.getHours()===8&&!document.querySelector('.palette')}),'Enter adds it');
 await page.evaluate(()=>[...document.querySelectorAll('.toast button,.toast .t-action')].find(b=>/Undo/.test(b.textContent)).click());await sleep(300);
 check(await page.evaluate(()=>state.events.length)===n,'Undo takes it back');
 await page.evaluate(()=>openSearch());await sleep(300);await page.keyboard.type('algebra');await sleep(300);
 check(await page.evaluate(()=>!document.querySelector('.pal-quick')&&!!document.querySelector('.pal-item')),'a plain search stays a search');
 await page.keyboard.press('Escape');await sleep(300);
 // Settings opens on the section asked for; calendar sharing is reachable
 await page.evaluate(()=>openSettings('appearance'));await sleep(900);
 check(await page.evaluate(()=>[...document.querySelectorAll('.theme-card .tc-name')].map(n=>n.textContent.trim()).join()==='Light,Dark,System'&&document.querySelector('.sr-item.active').textContent.trim()==='Appearance'),'Appearance opens with Light, Dark, System');
 await page.evaluate(()=>document.querySelector('.settings-close').click());await sleep(400);
 await page.evaluate(()=>daylightCalendarSettings(state.calendars[0]));await sleep(500);
 check(await page.evaluate(()=>{const g=[...document.querySelectorAll('.dl-manage .set-group-title')].find(n=>n.textContent.trim()==='Sharing');return !!g&&g.offsetHeight>0&&document.querySelector('.dl-inv-input').offsetWidth>0}),'Manage shows Sharing');
 check(app.errors.length===0,'no page errors',app.errors);
}catch(e){check(false,'ran to completion',String(e.stack).slice(0,400))}finally{await app.close()}
console.log(bad?'POLISH FAILED '+bad:'ALL OK');process.exit(bad?1:0);

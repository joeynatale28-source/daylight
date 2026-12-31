/* Typed times, quick add and custom repeat rules (dashboard/daylight-parse.js). Run: TZ=America/New_York node --test tests/parse.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import '../dashboard/daylight-parse.js';
const P=globalThis.daylightParse,now=new Date(2027,0,7,11,35);   // Thursday
const f=d=>`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
const q=t=>{const r=P.quickAdd(t,now,60);return r&&[r.title,f(r.start),f(r.end),r.allDay]};
test('typed times',()=>{
 for(const [t,v] of [['6:47p',1127],['6:47 PM',1127],['18:47',1127],['647pm',1127],['8a',480],['8',480],['3',900],['12am',0],['12pm',720],['noon',720],['07:15',435],['0:05',5],['8 p.m.',1200]])assert.equal(P.time(t),v,t);
 for(const t of ['','abc','25:00','13pm','6:75','0am'])assert.equal(P.time(t),null,t);
 assert.equal(P.time('8',1170),1200);assert.equal(P.time('8',500),480);
});
test('quick add',()=>{
 assert.deepEqual(q('dentist tue 8am'),['Dentist','2027-1-12 8:00','2027-1-12 9:00',false]);
 assert.deepEqual(q('swim practice 6:45-8pm thursday'),['Swim practice','2027-1-7 18:45','2027-1-7 20:00',false]);
 assert.deepEqual(q('meet sat 7:30am to noon'),['Meet','2027-1-9 7:30','2027-1-9 12:00',false]);
 assert.deepEqual(q('call 11am-1pm tomorrow'),['Call','2027-1-8 11:00','2027-1-8 13:00',false]);
 assert.deepEqual(q('lunch 11-1pm tomorrow'),['Lunch','2027-1-8 11:00','2027-1-8 13:00',false]);
 assert.deepEqual(q('study at 4 for 45 min'),['Study','2027-1-7 16:00','2027-1-7 16:45',false]);
 assert.deepEqual(q('book fair jan 20'),['Book fair','2027-1-20 0:00','2027-1-20 23:59',true]);
 assert.deepEqual(q('trip 1/3'),['Trip','2028-1-3 0:00','2028-1-3 23:59',true]);
 assert.deepEqual(q('run 9am'),['Run','2027-1-8 9:00','2027-1-8 10:00',false]);
 assert.deepEqual(q('party tomorrow 10pm-1am'),['Party','2027-1-8 22:00','2027-1-9 1:00',false]);
 assert.deepEqual(q('scan thu 9am'),['Scan','2027-1-14 9:00','2027-1-14 10:00',false]);
 for(const t of ['dentist','swim','tue 8am','period 4','day 2','','chapter 12 review','unit 1 a story'])assert.equal(q(t),null,t);
});
const dates=(start,rrule,n=8,extra={})=>{const ev={start,rrule,...extra},r=P.rule(ev),out=[];P.walk(ev,r,new Date(2028,0,1),d=>{out.push(`${d.getMonth()+1}/${d.getDate()}`);return out.length<n});return out.join(' ')};
test('custom repeat',()=>{
 const thu=new Date(2027,0,7,18,45);
 assert.equal(dates(thu,'FREQ=WEEKLY;BYDAY=MO,TU,TH',6),'1/7 1/11 1/12 1/14 1/18 1/19');
 assert.equal(dates(thu,'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;WKST=SU',5),'1/7 1/19 1/21 2/2 2/4');
 assert.equal(dates(thu,'FREQ=WEEKLY;BYDAY=MO;COUNT=3'),'1/7 1/11 1/18');
 assert.equal(dates(thu,'FREQ=DAILY;INTERVAL=3;COUNT=3'),'1/7 1/10 1/13');
 assert.equal(dates(thu,'FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR',4),'1/7 1/8 1/11 1/12');
 assert.equal(dates(new Date(2027,0,31,9),'FREQ=MONTHLY;COUNT=3'),'1/31 3/31 5/31');
 assert.equal(dates(thu,'FREQ=WEEKLY;UNTIL=20270121T235959Z'),'1/7 1/14 1/21');
 assert.equal(dates(new Date(2027,2,11,18,45),'FREQ=WEEKLY;COUNT=2'),'3/11 3/18');   // across the clock change
 assert.equal(P.rule({rrule:'FREQ=WEEKLY'}),null);
 assert.equal(P.rule({repeat:'daily',rrule:'FREQ=WEEKLY;COUNT=3'}),null);
 assert.equal(P.rule({rrule:'FREQ=MONTHLY;BYDAY=2TU'}),null);
 const r=P.rule({rrule:'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;COUNT=9;WKST=SU'});
 assert.equal(P.ruleString(r),'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;COUNT=9;WKST=SU');
 assert.equal(P.ruleText(r),'Every other week on Mon and Thu');
 assert.equal(P.ruleText(P.rule({rrule:'FREQ=WEEKLY;BYDAY=MO,TU,TH'})),'Every Mon, Tue and Thu');
});

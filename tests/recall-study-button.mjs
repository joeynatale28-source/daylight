/** Recall link in the event popover: a test on the Hungary Creek MS calendar shows "Study with Recall" (a link to
    study.joeynatale.com/study?test=<uid>), a Recall study session shows "Open in Recall", and other events show nothing.
    The popover only reads the event: the events list is unchanged after opening it. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
for(const theme of ['light','dark']){
 const app=await launch({width:1440,height:900,theme});const page=app.page;
 try{
  await app.load();await sleep(500);
  const before=await page.evaluate(()=>{const n=new Date(),y=n.getFullYear(),m=n.getMonth(),d=n.getDate();state.cursor=new Date(n);state.selected=new Date(n);state.view='agenda';
   let hc=state.calendars.find(c=>/^Hungary Creek MS/.test(c.name));if(!hc){hc={id:'cal-hcms-test',name:'Hungary Creek MS',color:'blue',hidden:false,subscribed:true};state.calendars.push(hc)}
   const own=state.calendars.find(c=>!c.builtin&&!c.subscribed)||state.calendars[0];
   state.events.push({id:9301,uid:'t1@hcms',title:'RCScience Test: Reactions',cal:hc.id,start:new Date(y,m,d,9),end:new Date(y,m,d,10),allDay:false,loc:'',desc:'',repeat:null,reminder:null},
    {id:9302,uid:'abc@recall',title:'RCStudy: Reactions',cal:own.id,start:new Date(y,m,d,15),end:new Date(y,m,d,15,30),allDay:false,loc:'',desc:'',repeat:null,reminder:null},
    {id:9303,uid:'p1@x',title:'RCPractice',cal:own.id,start:new Date(y,m,d,17),end:new Date(y,m,d,18),allDay:false,loc:'',desc:'',repeat:null,reminder:null});
   renderAll();return JSON.stringify(state.events)});
  await sleep(500);
  const open=async t=>{const pos=await page.evaluate(t=>{const c=[...document.querySelectorAll('.chip,.agenda-card,.ev,.tg-ev')].filter(e=>e.offsetParent&&(e.textContent||'').includes(t))[0];if(!c)return null;c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect();return{x:r.x+Math.min(r.width/2,40),y:r.y+r.height/2}},t);if(!pos)return null;await page.mouse.click(pos.x,pos.y);await sleep(500);
   return page.evaluate(()=>{const a=document.querySelector('.popover .dl-recall-btn');return a?{text:a.textContent.trim(),href:a.getAttribute('href'),target:a.target,h:a.getBoundingClientRect().height}:false})};
  const t=await open('RCScience');
  check(t&&t.text==='Study with Recall'&&t.href==='https://study.joeynatale.com/study?test=t1%40hcms'&&t.target==='_blank',theme+': test event shows Study with Recall',t);
  await page.screenshot({path:`/tmp/dl-recall-${theme}.png`});
  await page.keyboard.press('Escape');await sleep(400);
  const s=await open('RCStudy');
  check(s&&s.text==='Open in Recall'&&/study\?session=abc%40recall$/.test(s.href),theme+': Recall session shows Open in Recall',s);
  await page.keyboard.press('Escape');await sleep(400);
  const o=await open('RCPractice');
  check(o===false,theme+': other events show no Recall button',o);
  await page.keyboard.press('Escape');await sleep(400);
  check(await page.evaluate(b=>JSON.stringify(state.events)===b,before),theme+': events unchanged after opening popovers');
 }finally{await app.close()}
}
console.log(bad?'RECALL BUTTON FAILED '+bad:'RECALL BUTTON OK');process.exit(bad?1:0);

/** An event's selected/active look is temporary: nothing stays highlighted after closing, clicking away, adding or deleting. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const stuck=page=>page.evaluate(()=>[...document.querySelectorAll('.ev-selected,.dl-span-selected,.dl-span-active')].map(n=>n.className.toString().slice(0,40)).concat([...document.querySelectorAll('[style*="0px 0px 0px 2px"]')].filter(n=>/chip|agenda|ev|bar/.test(n.className.toString())).map(n=>'ring:'+n.className.toString().slice(0,30))));
for(const theme of ['light','dark'])for(const view of ['month','week','agenda']){
 const app=await launch({width:1440,height:900,theme});const page=app.page;
 try{
  await app.load();await sleep(500);
  const tag=theme+'/'+view+': ';
  await page.evaluate(v=>{const n=new Date(),y=n.getFullYear(),m=n.getMonth(),d=n.getDate();state.cursor=new Date(n);state.selected=new Date(n);state.view=v;
   const cal=state.calendars.find(c=>!c.builtin&&!c.subscribed)||state.calendars[0];
   state.events.push({id:9101,title:'HLOne',cal:cal.id,start:new Date(y,m,d,10),end:new Date(y,m,d,11),allDay:false,loc:'',desc:'',repeat:null,reminder:null},
    {id:9102,title:'HLSpan',cal:cal.id,start:new Date(y,m,d),end:new Date(y,m,d+2,23,59),allDay:true,loc:'',desc:'',repeat:null,reminder:null});renderAll()},view);await sleep(500);
  const click=async t=>{const pos=await page.evaluate(t=>{const c=[...document.querySelectorAll('.chip,.dl-continuous-bar,.agenda-card,.ev,.tg-ev,button')].filter(e=>e.offsetParent&&(e.textContent||'').includes(t)).sort((a,b)=>(b.matches('.chip,.dl-continuous-bar,.agenda-card,.ev')-a.matches('.chip,.dl-continuous-bar,.agenda-card,.ev'))||a.textContent.length-b.textContent.length)[0];if(!c)return null;c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect();return{x:r.x+Math.min(r.width/2,50),y:r.y+r.height/2}},t);if(!pos)return false;await page.mouse.click(pos.x,pos.y);await sleep(450);return true};
  for(const t of ['HLOne','HLSpan']){
   if(!await click(t))continue;
   const open=await page.evaluate(()=>!!document.querySelector('.popover'));
   const during=await stuck(page);
   await page.keyboard.press('Escape');await sleep(450);
   check(open,tag+t+' opens its popover');
   check((await stuck(page)).length===0,tag+t+' no highlight after closing (was '+during.length+' while open)',await stuck(page));
   await click(t);await page.mouse.click(1000,20);await sleep(400);   // click away
   check((await stuck(page)).length===0,tag+t+' no highlight after clicking away',await stuck(page));
   await click(t);await click('HLOne')||0;await page.mouse.click(1000,20);await sleep(400);
   check((await stuck(page)).length===0,tag+t+' no highlight after selecting something else then away',await stuck(page));
  }
  await page.evaluate(()=>{state.events=state.events.filter(e=>!/^HL/.test(e.title));renderAll()});await sleep(300);
  await page.evaluate(()=>openEventForm(null,new Date()));await sleep(400);
  await page.type('#efTitle','ZZHL');await page.click('[data-save]');await sleep(800);
  check((await stuck(page)).length===0,tag+'no highlight after adding an event',await stuck(page));
  await click('ZZHL');await page.evaluate(()=>document.querySelector('.popover [data-act="more"]')?.click());await sleep(300);
  await page.evaluate(()=>[...document.querySelectorAll('.menu-item.danger')].find(b=>/Delete event/.test(b.textContent))?.click());await sleep(500);
  await page.evaluate(()=>{const b=document.querySelector('[data-ok]');if(b)b.click()});await sleep(700);
  await page.mouse.click(1000,20);await sleep(300);
  check((await stuck(page)).length===0,tag+'no highlight after deleting it',await stuck(page));
  check(await page.evaluate(()=>!state.events.some(e=>e.title==='ZZHL')),tag+'test event is gone');
  // the calendar color of an event is unchanged by selecting it
  const col=async()=>page.evaluate(()=>{const c=[...document.querySelectorAll('.chip,.dl-continuous-bar,.agenda-card .ac-dot,.ev')].find(e=>e.offsetParent&&/HL/.test(e.textContent+(e.parentElement?.textContent||'')));return c?c.style.cssText:null});
  const a=await col();await click('HLOne');await page.keyboard.press('Escape');await sleep(450);
  check((await col())===a,tag+'event color untouched',[a,await col()]);
 }finally{await app.close()}
}
console.log(bad?'HIGHLIGHT FAILED '+bad:'HIGHLIGHT OK');process.exit(bad?1:0);

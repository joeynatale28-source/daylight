/** App switcher in the sidebar corner: Daylight selector with up/down chevron; menu lists Daylight + Shelf; Shelf navigates; closes on click-off and Escape. */
import fs from 'node:fs';
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const shots=process.env.SHOTS;
for(const theme of ['light','dark']){
 const app=await launch({width:1440,height:900,theme});const page=app.page;
 try{
  await app.load();await sleep(600);
  const t=theme+': ';
  const sw=await page.evaluate(()=>{const b=document.querySelector('#sidebar .app-switch');if(!b)return null;const r=b.getBoundingClientRect();return{txt:b.textContent.trim(),svg:b.querySelectorAll('svg path').length,x:r.x+r.width/2,y:r.y+r.height/2,top:r.top,left:r.left}});
  check(sw&&sw.txt==='Daylight'&&sw.svg===2,t+'selector shows "Daylight" with an up/down chevron (two arrows)',sw);
  const press=async()=>{const q=await page.evaluate(()=>{const r=document.querySelector('#sidebar .app-switch').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});await page.mouse.click(q.x,q.y)};
  await press();await sleep(400);
  const m=await page.evaluate(()=>{const m=document.querySelector('.dl-app-menu');return m?[...m.querySelectorAll('.menu-item')].map(b=>b.textContent.trim()):null});
  check(m&&m.join()==='Daylight,Shelf',t+'menu lists Daylight and Shelf',m);
  if(shots&&theme)await page.screenshot({path:`${shots}/switcher-${theme}.png`});
  await page.keyboard.press('Escape');await sleep(400);
  check(!(await page.$('.dl-app-menu')),t+'Escape closes it');
  await press();await sleep(300);await page.mouse.click(1000,20);await sleep(700);
  check(!(await page.$('.dl-app-menu')),t+'click-off closes it');
  await press();await sleep(500);await press();await sleep(700);
  check(!(await page.$('.dl-app-menu')),t+'second press on the selector closes it');
  // choosing Shelf navigates to Shelf's site (same origin on Pages = the saved session is reused)
  await sleep(500);await press();await sleep(500);
  const nav=page.waitForRequest(r=>/\/shelf\/?$/.test(r.url()),{timeout:4000}).catch(()=>null);
  await page.evaluate(()=>[...document.querySelectorAll('.dl-app-menu .menu-item')].find(b=>/Shelf/.test(b.textContent)).click());
  const req=await nav;await sleep(300);
  check(!!req||/shelf/.test(page.url()),t+'choosing Shelf goes to https://joeynatale28-source.github.io/shelf/',page.url());
 }finally{await app.close()}
}
console.log(bad?'SWITCHER FAILED '+bad:'SWITCHER OK');process.exit(bad?1:0);

import {launch} from './harness.mjs';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad=1};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(const theme of ['light','dark']) for(const rail of [false]){
 const tag=theme+(rail?' rail':' expanded');
 const app=await launch({width:1440,height:900,theme});await app.load();const p=app.page;
 if(rail){await p.click('#collapseBtn');await wait(300);}
 const before=await p.evaluate(()=>['#sidebar','#headerBand'].map(s=>JSON.stringify(document.querySelector(s).getBoundingClientRect())).join());
 const sels=rail?['.logo-tile','#appSwitchBtn']:['.logo-tile','.brand-name','.brand-sub','#appSwitchBtn'];
 for(const sel of sels){
  await p.click('#sidebar '+sel);await wait(220);
  const g=await p.evaluate(()=>{const m=document.querySelector('.dl-appmenu');if(!m)return null;const r=m.getBoundingClientRect(),b=document.querySelector('#sidebar .brand-switch').getBoundingClientRect(),l=document.querySelector('#sidebar .logo-tile').getBoundingClientRect();return {ml:r.left,bl:b.left,ll:l.left,top:r.top,bb:b.bottom,w:r.width,right:r.right,bottom:r.bottom}});
  ok(!!g,tag+' click '+sel+' opens');
  if(g){ok(Math.abs(g.ml-g.bl)<=1,tag+' menu left '+g.ml.toFixed(1)+' = brand block left '+g.bl.toFixed(1)+' (logo left '+g.ll.toFixed(1)+')');ok(Math.abs(g.top-g.bb-4)<=1,tag+' just below block');ok(g.right<=1440&&g.bottom<=900&&g.ml>=0,tag+' on screen');}
  if(sel==='.logo-tile'){await p.hover('.dl-am-item:nth-child(3)');await wait(100);await p.mouse.move(700,500);await wait(100);
   await p.screenshot({path:`/tmp/al-${theme}-${rail?'rail':'exp'}.png`,clip:{x:0,y:0,width:400,height:300}});}
  if(sel==='.logo-tile'){const after=await p.evaluate(()=>['#sidebar','#headerBand'].map(s=>JSON.stringify(document.querySelector(s).getBoundingClientRect())).join());ok(after===before,tag+' layout not pushed');}
  // clicking the block again closes
  await p.click('#sidebar '+sel);await wait(220);
  ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),tag+' click '+sel+' again closes');
 }
 await p.click('#sidebar .brand-name').catch(()=>p.click('#sidebar .logo-tile'));await wait(200);
 const m=await p.evaluate(()=>{const m=document.querySelector('.dl-appmenu'),it=[...m.querySelectorAll('.dl-am-item')],cs=getComputedStyle(m);return {w:Math.round(m.getBoundingClientRect().width),pad:cs.paddingTop,rad:cs.borderTopLeftRadius,names:it.map(x=>x.querySelector('.dl-am-name').textContent).join(),h:it.map(x=>Math.round(x.getBoundingClientRect().height)).join(),chk:it.map(x=>x.getAttribute('aria-checked')).join(),sub:m.querySelectorAll('.dl-as-sub').length,ic:it.map(x=>Math.round(x.querySelector('svg').getBoundingClientRect().width)).join()}});
 ok(m.w===232&&m.pad==='6px'&&m.rad==='12px'&&m.names==='Daylight,Shelf,Letter'&&m.h==='44,44,44'&&m.chk==='true,false,false'&&m.sub===0&&m.ic==='20,20,20',tag+' menu '+JSON.stringify(m));
 await p.keyboard.press('Escape');await wait(120);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')&&document.activeElement.classList.contains('brand-home')),tag+' Escape closes, focus on brand block');
 await p.click('#sidebar .logo-tile');await wait(150);await p.mouse.click(700,27);await wait(100);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),tag+' outside click closes');
 await app.close();
}
for(const theme of ['light','dark']){
 const app=await launch({width:1440,height:900,theme});await app.load();const p=app.page;
 await p.click('#collapseBtn');await wait(300);
 ok(await p.evaluate(()=>!document.getElementById('appSwitchBtn')),theme+' collapsed: no chevron button');
 await p.click('#sidebar .logo-tile');await wait(200);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),theme+' collapsed: logo opens no menu');
 await app.close();}
{const app=await launch({width:800,height:700,theme:'light'});await app.load();const p=app.page;
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById('appSwitchBtn')).display==='none'),'tablet auto-collapsed: chevron hidden');
 await p.click('#sidebar .logo-tile');await wait(200);ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),'tablet: logo opens no menu');await app.close();}
console.log(bad?'SWITCH FAIL':'SWITCH OK');process.exit(bad);

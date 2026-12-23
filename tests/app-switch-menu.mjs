import {launch} from './harness.mjs';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad=1};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(const theme of ['light','dark']){
 const app=await launch({width:1440,height:900,theme});await app.load();const p=app.page;
<<<<<<< Updated upstream
 const g=await p.evaluate(()=>{const b=document.getElementById('appSwitchBtn'),t=document.querySelector('#sidebar .brand-text'),r=b.getBoundingClientRect();return {w:r.width,h:r.height,gap:r.left-t.getBoundingClientRect().right,cl:document.getElementById('collapseBtn').getBoundingClientRect().left-r.left,bg:getComputedStyle(b).backgroundColor}});
 ok(g.w===28&&g.h===32&&g.gap<14&&g.cl>40&&g.bg==='rgba(0, 0, 0, 0)',theme+' expanded chevron button');
 for(const sel of ['.logo-tile','.brand-name','.brand-sub','#appSwitchBtn']){await p.click('#sidebar '+sel);await wait(200);ok(await p.evaluate(()=>!!document.querySelector('.dl-appmenu')),theme+' click '+sel+' opens');await p.keyboard.press('Escape');await wait(120);}
 ok(await p.evaluate(()=>document.activeElement.id==='appSwitchBtn'),theme+' focus returns to chevron');
=======
 if(rail){await p.click('#collapseBtn');await wait(250);}
 const btn=await p.evaluate(()=>{const b=document.getElementById('appSwitchBtn'),t=document.querySelector('#sidebar .brand-text'),l=document.querySelector('#sidebar .logo-tile'),c=document.getElementById('collapseBtn');const r=b.getBoundingClientRect(),cs=getComputedStyle(b);return {w:r.width,h:r.height,left:r.left,top:r.top,bg:cs.backgroundColor,border:cs.borderTopWidth,textRight:t&&t.getBoundingClientRect().right,logoBottom:l.getBoundingClientRect().bottom,logoCx:l.getBoundingClientRect().left+l.getBoundingClientRect().width/2,cx:r.left+r.width/2,collapseLeft:c&&c.getBoundingClientRect().left}});
 // the whole brand block is the button: every part of it opens the menu
 ok(btn.w>(rail?30:150),tag+' one button around the brand block ('+Math.round(btn.w)+'x'+Math.round(btn.h)+')');
 ok(btn.bg==='rgba(0, 0, 0, 0)'&&btn.border==='0px',tag+' no background/border at rest');
 for(const part of rail?['.logo-tile','.app-chev']:['.logo-tile','.brand-name','.brand-sub','.app-chev']){
  await p.click('#appSwitchBtn '+part);await wait(150);
  ok(await p.evaluate(()=>!!document.querySelector('.dl-appmenu')),tag+' '+part+' opens the menu');
  await p.keyboard.press('Escape');await wait(80);
 }
 await p.mouse.move(900,500);await p.evaluate(()=>document.activeElement.blur());
>>>>>>> Stashed changes
 await p.click('#appSwitchBtn');await wait(250);
 const m=await p.evaluate(()=>{const m=document.querySelector('.dl-appmenu'),it=[...m.querySelectorAll('.dl-am-item')];return {w:Math.round(m.getBoundingClientRect().width),names:it.map(x=>x.querySelector('.dl-am-name').textContent).join(),h:it.map(x=>Math.round(x.getBoundingClientRect().height)).join(),chk:it.map(x=>x.getAttribute('aria-checked')).join(),sub:m.querySelectorAll('.dl-as-sub').length}});
 ok(m.w===232&&m.names==='Daylight,Shelf,Letter'&&m.h==='44,44,44'&&m.chk==='true,false,false'&&m.sub===0,theme+' menu '+JSON.stringify(m));
 await p.keyboard.press('ArrowDown');await wait(60);ok(await p.evaluate(()=>document.activeElement.textContent.includes('Shelf')),theme+' ArrowDown');
 await p.keyboard.press('Escape');await wait(120);
 await p.click('#appSwitchBtn');await wait(150);await p.mouse.click(700,27);await wait(100);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),theme+' outside click closes');
 ok(await p.evaluate(()=>!document.querySelector('.dl-view-seg')),theme+' no header view switcher');
 // collapsed: no switcher at all
 await p.click('#collapseBtn');await wait(300);
 ok(await p.evaluate(()=>!document.getElementById('appSwitchBtn')&&getComputedStyle(document.querySelector('#sidebar .brand-switch')).cursor==='default'),theme+' collapsed: no chevron button');
 for(const sel of ['.logo-tile']){await p.click('#sidebar '+sel);await wait(200);ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),theme+' collapsed: logo opens no menu');}
 await app.close();
}
// auto-collapsed tablet width
{const app=await launch({width:800,height:700,theme:'light'});await app.load();const p=app.page;
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById('appSwitchBtn')).display==='none'),'tablet: chevron hidden');
 await p.click('#sidebar .logo-tile');await wait(200);ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),'tablet: logo opens no menu');await app.close();}
console.log(bad?'SWITCH FAIL':'SWITCH OK');process.exit(bad);

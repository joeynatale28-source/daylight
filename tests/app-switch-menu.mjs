import {launch} from './harness.mjs';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad=1};
for(const theme of ['light','dark']){
 const app=await launch({width:1440,height:900,theme});await app.load();const p=app.page;
 await p.click('#appSwitchBtn');await new Promise(r=>setTimeout(r,200));
 const info=await p.evaluate(()=>{const m=document.querySelector('.dl-appswitch');const it=[...m.querySelectorAll('.dl-as-item')];return {n:it.length,names:it.map(x=>x.querySelector('.dl-as-name').textContent),checked:it.map(x=>x.getAttribute('aria-checked')),hrefs:it.map(x=>x.getAttribute('href')),exp:document.getElementById('appSwitchBtn').getAttribute('aria-expanded'),focus:document.activeElement.className,top:Math.round(m.getBoundingClientRect().top),z:getComputedStyle(m).zIndex}});
 ok(info.n===3&&info.names.join()==='Daylight,Shelf,Letter',theme+' three apps '+info.names);
 ok(info.checked.join()==='true,false,false',theme+' Daylight checked');
 ok(info.hrefs[1]==='https://drive.joeynatale.com/'&&info.hrefs[2]==='https://mail.joeynatale.com/',theme+' hrefs');
 ok(info.exp==='true',theme+' aria-expanded');
 await p.keyboard.press('ArrowDown');await new Promise(r=>setTimeout(r,80));
 ok(await p.evaluate(()=>document.activeElement.querySelector('.dl-as-name').textContent)==='Shelf',theme+' ArrowDown');
 await p.keyboard.press('Escape');await new Promise(r=>setTimeout(r,250));
 ok(await p.evaluate(()=>!document.querySelector('.dl-appswitch')&&document.activeElement.id==='appSwitchBtn'),theme+' Escape closes, focus returns');
 await p.click('#appSwitchBtn');await new Promise(r=>setTimeout(r,150));
 await p.mouse.click(800,500);await new Promise(r=>setTimeout(r,250));
 ok(await p.evaluate(()=>!document.querySelector('.dl-appswitch')),theme+' outside click closes');
 await p.click('#appSwitchBtn');await new Promise(r=>setTimeout(r,200));
 await p.screenshot({path:`/tmp/sw-${theme}.png`,clip:{x:0,y:0,width:380,height:260}});
 await app.close();
}
console.log(bad?'SWITCH FAIL':'SWITCH OK');process.exit(bad);

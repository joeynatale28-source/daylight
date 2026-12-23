import {launch} from './harness.mjs';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad=1};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(const theme of ['light','dark']) for(const rail of [false,true]){
 const tag=theme+(rail?' rail':' expanded');
 const app=await launch({width:1440,height:900,theme});await app.load();const p=app.page;
 if(rail){await p.click('#collapseBtn');await wait(250);}
 const btn=await p.evaluate(()=>{const b=document.getElementById('appSwitchBtn'),t=document.querySelector('#sidebar .brand-text'),l=document.querySelector('#sidebar .logo-tile'),c=document.getElementById('collapseBtn');const r=b.getBoundingClientRect(),cs=getComputedStyle(b);return {w:r.width,h:r.height,left:r.left,top:r.top,bg:cs.backgroundColor,border:cs.borderTopWidth,textRight:t&&t.getBoundingClientRect().right,logoBottom:l.getBoundingClientRect().bottom,logoCx:l.getBoundingClientRect().left+l.getBoundingClientRect().width/2,cx:r.left+r.width/2,collapseLeft:c&&c.getBoundingClientRect().left}});
 if(!rail){ok(btn.w===28&&btn.h===32,tag+' button 28x32');ok(btn.left-btn.textRight<14&&btn.left>btn.textRight-10,tag+' sits right of brand text (gap '+Math.round(btn.left-btn.textRight)+')');ok(btn.collapseLeft-btn.left>40,tag+' collapse « separate');}
 else{ok(btn.top>=btn.logoBottom-1&&Math.abs(btn.cx-btn.logoCx)<2,tag+' centered under logo');}
 ok(btn.bg==='rgba(0, 0, 0, 0)'&&btn.border==='0px',tag+' no background/border');
 for(const sel of (rail?['.logo-tile']:['.logo-tile','.brand-name','.brand-sub'])){await p.click('#sidebar '+sel);await wait(200);const o=await p.evaluate(()=>!!document.querySelector('.dl-appmenu'));ok(o,tag+' click '+sel+' opens');await p.keyboard.press('Escape');await wait(120);}
 ok(await p.evaluate(()=>!document.querySelector('.dl-view-seg')),tag+' no view switcher in header');
 await p.click('#appSwitchBtn');await wait(250);
 const m=await p.evaluate(()=>{const m=document.querySelector('.dl-appmenu');const it=[...m.querySelectorAll('.dl-am-item')];const r=m.getBoundingClientRect(),cs=getComputedStyle(m);return {w:Math.round(r.width),pad:cs.paddingTop,rad:cs.borderTopLeftRadius,bg:cs.backgroundColor,names:it.map(x=>x.querySelector('.dl-am-name').textContent),h:it.map(x=>Math.round(x.getBoundingClientRect().height)),chk:it.map(x=>x.getAttribute('aria-checked')+':'+(x.querySelector('.dl-am-ck').children.length)),sub:m.querySelectorAll('.dl-as-sub,.dl-as-logo').length,icon:it.map(x=>Math.round(x.querySelector('svg').getBoundingClientRect().width)),fsz:getComputedStyle(it[0].querySelector('.dl-am-name')).fontSize,fw:getComputedStyle(it[0].querySelector('.dl-am-name')).fontWeight,left:r.left,top:r.top,exp:document.getElementById('appSwitchBtn').getAttribute('aria-expanded'),btnBottom:document.getElementById('appSwitchBtn').getBoundingClientRect().bottom,focus:document.activeElement.querySelector('.dl-am-name')?.textContent,col:getComputedStyle(it[0].querySelector('svg')).color}});
 ok(m.names.join()==='Daylight,Shelf,Letter',tag+' rows '+m.names);
 ok(m.w===232&&m.pad==='6px'&&m.rad==='12px',tag+' card '+m.w+'/'+m.pad+'/'+m.rad+' bg '+m.bg);
 ok(m.h.every(h=>h===44),tag+' rows 44px '+m.h);
 ok(m.icon.every(w=>w===20)&&m.fsz==='15px'&&m.fw==='500',tag+' 20px icon, 15px/500');
 ok(m.chk.join()==='true:1,false:0,false:0',tag+' check only on Daylight '+m.chk);
 ok(m.sub===0,tag+' no subtitles/tiles');
 ok(Math.abs(m.top-m.btnBottom-4)<1&&m.exp==='true'&&m.focus==='Daylight',tag+' drops below button, focus on current');
 ok(m.col===(theme==='dark'?'rgb(255, 255, 255)':'rgb(17, 17, 17)'),tag+' icon color '+m.col);
 await p.hover('.dl-am-item:nth-child(2)');await wait(150);
 const hv=await p.evaluate(()=>getComputedStyle(document.querySelectorAll('.dl-am-item')[1]).backgroundColor);
 ok(hv===(theme==='dark'?'rgb(46, 46, 46)':'rgb(236, 235, 230)'),tag+' hover '+hv);
 await p.screenshot({path:`/tmp/sw-${theme}-${rail?'rail':'exp'}.png`,clip:{x:0,y:0,width:400,height:300}});
 await p.keyboard.press('ArrowDown');await wait(60);
 ok(await p.evaluate(()=>document.activeElement.querySelector('.dl-am-name').textContent)==='Shelf',tag+' ArrowDown');
 await p.keyboard.press('Escape');await wait(100);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')&&document.activeElement.id==='appSwitchBtn'),tag+' Escape closes, focus back');
 await p.click('#appSwitchBtn');await wait(150);await p.mouse.click(700,27);await wait(100);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),tag+' outside click closes');
 await p.click('#appSwitchBtn');await wait(150);await p.click('.dl-am-item');await wait(100);
 ok(await p.evaluate(()=>!document.querySelector('.dl-appmenu')),tag+' Daylight row just closes');
 await app.close();
}
console.log(bad?'SWITCH FAIL':'SWITCH OK');process.exit(bad);

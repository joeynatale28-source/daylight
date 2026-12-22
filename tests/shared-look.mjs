/** The look shared with Shelf (theme + accent, cookie jn-look): Daylight opens in what Shelf set, writes it back on Save, and follows a later change on focus. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const app=await launch({width:1440,height:900,theme:'dark'});const p=app.page;
try{
 await p.evaluateOnNewDocument(()=>{document.cookie='jn-look='+encodeURIComponent('light|#FFFFFF|'+Date.now())+'; path=/'});
 await app.load();
 const r=await p.evaluate(()=>({theme:document.documentElement.dataset.theme,mode:state.themeMode,accent:state.accent,css:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()}));
 check(r.theme==='light'&&r.mode==='light','opens in the theme Shelf set (Light)',r);
 check(r.accent==='#FFFFFF'&&r.css==='#171717','white accent on Light is drawn in the text color so it stays visible',r);
 await p.evaluate(()=>openSettings('appearance'));await sleep(900);
 check(await p.evaluate(()=>document.querySelectorAll('.dl-accent-sw .dl-sw').length===8),'Appearance has the same accent swatches as Shelf');
 await p.evaluate(()=>{[...document.querySelectorAll('.theme-card')].find(c=>/Dark/.test(c.textContent)).click();document.querySelector('.dl-sw[title=Teal]').click()});await sleep(300);
 await p.evaluate(()=>document.querySelector('.settings-savebar [data-save]').click());await sleep(1500);
 const ck=await p.evaluate(()=>decodeURIComponent(document.cookie));
 check(/jn-look=dark\|#2BB3A3\|\d+/.test(ck),'Save writes the look for Shelf',ck);
 await p.keyboard.press('Escape');await sleep(500);
 await p.evaluate(()=>{document.cookie='jn-look='+encodeURIComponent('system|#E5534B|'+(Date.now()+5))+'; path=/';window.dispatchEvent(new Event('focus'))});await sleep(400);
 const f=await p.evaluate(()=>({mode:state.themeMode,accent:state.accent}));
 check(f.mode==='system'&&f.accent==='#E5534B','a later change made in Shelf applies when Daylight gets focus',f);
 check(!app.errors.length,'no page errors',app.errors);
}finally{await app.close()}
console.log(bad?'LOOK FAILED '+bad:'LOOK OK');process.exit(bad?1:0);

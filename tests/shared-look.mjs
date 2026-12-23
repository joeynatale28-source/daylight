/** The look shared with Letter and Shelf (theme + accent: account metadata ui_look and the jn-look cookie): Daylight opens in it, saves it, and follows a later change. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const app=await launch({width:1440,height:900,theme:'dark'});const p=app.page;
const now=()=>p.evaluate(()=>({theme:document.documentElement.dataset.theme,mode:state.themeMode,accent:state.accent,css:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()}));
const other=(mode,accent)=>p.evaluate((m,a)=>{document.cookie='jn-look='+encodeURIComponent(m+'|'+a+'|'+(Date.now()+5)+'|')+'; path=/';window.dispatchEvent(new Event('focus'))},mode,accent);
try{
 await p.evaluateOnNewDocument(()=>{if(!/jn-look/.test(document.cookie))document.cookie='jn-look='+encodeURIComponent('light|#FFFFFF|'+Date.now()+'|')+'; path=/'});
 await app.load();
 let r=await now();
 check(r.theme==='light'&&r.mode==='light','opens in the theme another app set',r);
 check(r.accent==='#FFFFFF'&&r.css==='#191817','a white accent on Light is drawn in the text color',r);
 await p.evaluate(()=>openSettings('appearance'));await sleep(700);
 check(await p.evaluate(()=>document.querySelectorAll('.dl-accents .dl-accent').length===8),'Appearance has the seven accents and Custom');
 await p.evaluate(()=>{document.querySelector('.theme-card[aria-label="Theme: Dark"]').click();document.querySelector('.dl-accent[title=Teal]').click()});await sleep(200);
 check(/jn-look=light/.test(await p.evaluate(()=>decodeURIComponent(document.cookie))),'a preview is not shared before Save');
 await p.evaluate(()=>document.querySelector('.settings-savebar [data-save]').click());await sleep(1400);
 check(/jn-look=dark\|#2BB3A3\|\d+/.test(await p.evaluate(()=>decodeURIComponent(document.cookie))),'Save shares the look on this browser');
 const meta=await p.evaluate(()=>(window.__metaUpdates||[]).filter(x=>x&&x.ui_look).pop());
 check(meta&&/^dark\|#2BB3A3\|\d+$/.test(meta.ui_look)&&meta.ui_theme==='dark','Save writes the look to the account',meta);
 await p.keyboard.press('Escape');await sleep(500);
 await other('system','#E5534B');await sleep(400);r=await now();
 check(r.mode==='system'&&r.accent==='#E5534B','a later change in another app applies when Daylight gets focus',r);
 check(!app.errors.length,'no page errors',app.errors);
}finally{await app.close()}
console.log(bad?'LOOK FAILED '+bad:'LOOK OK');process.exit(bad?1:0);

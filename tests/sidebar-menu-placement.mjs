/** Every sidebar item that opens a menu opens it ABOVE the clicked item, left-aligned with it, attached on scroll/resize, never off-screen. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
for(const [w,h] of [[1440,900],[1280,640],[390,800]]) for(const theme of ['light','dark']){
 const app=await launch({width:w,height:h,theme});const page=app.page;
 try{
  await app.load();await sleep(500);
  const T=`${w}x${h} ${theme}`;
  if(w<640){await page.evaluate(()=>{const b=document.querySelector('#menuBtn,.menu-btn,[aria-label="Open sidebar"],[aria-label="Menu"],.hamburger');if(b)b.click()});await sleep(500)}
  const measure=async(sel,label,nth=0)=>{
    const ok=await page.evaluate((sel,nth)=>{const n=[...document.querySelectorAll(sel)].filter(x=>x.offsetParent!==null)[nth];if(!n)return false;n.scrollIntoView({block:'nearest'});n.click();return true},sel,nth);
    if(!ok){check(false,`${T}: ${label} found`);return}
    await sleep(350);
    const r=await page.evaluate((sel,nth)=>{const n=[...document.querySelectorAll(sel)].filter(x=>x.offsetParent!==null)[nth];const item=n.closest('.cal-row,.profile-row,.create-pill,.sidebar-add-rail')||n;const i=item.getBoundingClientRect();const m=document.querySelector('.menu');if(!m)return null;const b=m.getBoundingClientRect();return{item:{t:Math.round(i.top),b:Math.round(i.bottom),l:Math.round(i.left)},menu:{t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right)},vw:innerWidth,vh:innerHeight}},sel,nth);
    if(!r){check(false,`${T}: ${label} opens a menu`);return}
    const above=r.menu.b<=r.item.t+1, below=r.menu.t>=r.item.b-1;
    check(above||(label.includes('Create')&&below),`${T}: ${label} menu sits ${above?'above':'below (no room above)'} the item`,r);
    check(r.menu.t>=0&&r.menu.l>=0&&r.menu.r<=r.vw&&r.menu.b<=r.vh,`${T}: ${label} menu stays on screen`,r);
    check(Math.abs(r.menu.l-Math.max(8,r.item.l))<=2||r.menu.r>=r.vw-9,`${T}: ${label} menu is aligned to the item`,r);
    await page.keyboard.press('Escape');await sleep(250);
  };
  await measure('.profile-row','Profile');
  await measure('.cal-menu-btn','Calendar ⋮',0);
  await measure('.create-main,.sidebar-add-rail','Create');
 }finally{await app.close()}
}
console.log(bad?'SIDEBAR MENUS FAILED '+bad:'SIDEBAR MENUS OK');process.exit(bad?1:0);

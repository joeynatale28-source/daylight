/** The shared account profile (account_profiles) updates Daylight's name, photo and email live. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
for(const theme of ['light','dark']){
 const app=await launch({width:1440,height:900,theme});const page=app.page;
 try{await app.load();await sleep(500);
  const uid=await page.evaluate(()=>daylightCloud.user&&daylightCloud.user.id);
  const mkUrl=id=>`https://pqnhcxtbaadzchtfufit.supabase.co/storage/v1/object/public/avatars/${id}/avatar.png?v=1`;
  const r1=await page.evaluate((uid,url)=>({changed:daylightCloud.applyAccountProfile({id:uid,email:'new@example.com',full_name:'Renamed Person',avatar_url:url}),name:document.querySelector('.profile-name')?.textContent,email:document.querySelector('.profile-email')?.textContent,img:document.querySelector('#sidebar .profile img, #sidebar .avatar img, #sidebar img[src*="/avatars/"]')?.getAttribute('src')||null}),uid,mkUrl(uid));
  check(r1.changed&&r1.name==='Renamed Person',theme+': a profile change from another app updates the name in the sidebar',r1);
  check(r1.email==='new@example.com',theme+': ...and the email',r1);
  check(!!r1.img&&r1.img.includes('/avatars/'+uid),theme+': ...and the profile picture',r1);
  const r2=await page.evaluate((uid)=>({changed:daylightCloud.applyAccountProfile({id:uid,email:'new@example.com',full_name:'Renamed Person',avatar_url:'https://evil.example/x.png'}),img:!!document.querySelector('#sidebar img[src*="evil"]')}),uid);
  check(r2.changed&&!r2.img,theme+': a picture outside the account\'s own folder is ignored',r2);
  const r3=await page.evaluate(()=>daylightCloud.applyAccountProfile({id:'00000000-0000-4000-8000-000000000000',full_name:'Someone Else',email:'x@y.z',avatar_url:null}));
  check(r3===false,theme+': another account\'s profile row is ignored');
 }finally{await app.close()}
}
console.log(bad?'PROFILE FAILED '+bad:'PROFILE OK');process.exit(bad?1:0);

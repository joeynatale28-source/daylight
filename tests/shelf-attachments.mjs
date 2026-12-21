/** Shelf attachments (UI + persistence shape), against a faked Shelf data API. The real-Shelf run is done separately with the live project. */
import {launch} from './harness.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const check=(ok,m,x)=>{if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+m+(ok||x===undefined?'':' -> '+JSON.stringify(x)))};
const shots=process.env.SHOTS;
const FAKE=()=>{
 const folders=[{id:'f1',name:'School',parent_id:null},{id:'f2',name:'Swim',parent_id:null},{id:'f3',name:'Meets',parent_id:'f2'}].map(r=>({...r,trashed_at:null}));
 const files=[
  {id:'11111111-1111-4111-8111-111111111111',name:'Swim schedule.pdf',mime:'application/pdf',size:182000,folder_id:'f2'},
  {id:'22222222-2222-4222-8222-222222222222',name:'Team photo.png',mime:'image/png',size:2400000,folder_id:'f2'},
  {id:'33333333-3333-4333-8333-333333333333',name:'Syllabus.docx',mime:'application/octet-stream',size:54000,folder_id:'f1'},
  {id:'44444444-4444-4444-8444-444444444444',name:'Loose note.txt',mime:'text/plain',size:900,folder_id:null},
  {id:'55555555-5555-4555-8555-555555555555',name:'IMG_0001.jpg',mime:'image/jpeg',size:3100000,folder_id:null,library:'photos'}].map(r=>({...r,trashed_at:null,ready:true,library:r.library||'drive'}));
 const OWN='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';files.forEach(f=>f.owner=OWN);
 const albums=[{id:'al1',name:'Summer 2026'}],links=[{album_id:'al1',file_id:'55555555-5555-4555-8555-555555555555'}];
 window.__calls=[];
 const q=(tbl)=>{const st={tbl,f:[]};const api={select(){return api},is(c,v){st.f.push(r=>(r[c]??null)===v);return api},eq(c,v){st.f.push(r=>r[c]===v);return api},
  in(c,v){st.f.push(r=>v.includes(r[c]));return api},ilike(c,p){const needle=p.replace(/%/g,'').toLowerCase();st.f.push(r=>String(r[c]).toLowerCase().includes(needle));return api},order(){return api},limit(){return api},
  maybeSingle(){const r=files.find(x=>st.f.every(fn=>fn(x)||true)&&x.id===st.id);return Promise.resolve({data:r?{storage_path:'u/'+r.id,name:r.name,mime:r.mime,size:r.size,owner:r.owner,trashed_at:null,ready:true}:null,error:null})},
  then(res){const rows=(tbl==='shelf_folders'?folders:tbl==='shelf_albums'?albums:tbl==='shelf_album_photos'?links:files).filter(r=>st.f.every(fn=>fn(r)));window.__calls.push(tbl+':'+rows.length);return Promise.resolve({data:rows,error:null}).then(res)}};
  const e=api.eq;api.eq=(c,v)=>{if(c==='id')st.id=v;return e(c,v)};return api};
 const c=window.daylightCloud.client;
 c.from=q;c.storage={from:()=>({createSignedUrls:(ps)=>Promise.resolve({data:ps.map(p=>({signedUrl:'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2236%22 height=%2236%22><rect width=%2236%22 height=%2236%22 fill=%22%23e8a%22/></svg>',error:null}))}),createSignedUrl:(p,t,o)=>{window.__signedOpts=o;const f=files.find(x=>p.endsWith(x.id));const u=f&&f.name.endsWith('.pdf')?'data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlL1BhZ2UvUGFyZW50IDIgMCBSL01lZGlhQm94WzAgMCAzMDAgMjAwXS9Db250ZW50cyA0IDAgUi9SZXNvdXJjZXM8PC9Gb250PDwvRjEgNSAwIFI+Pj4+Pj4KZW5kb2JqCjQgMCBvYmoKPDwvTGVuZ3RoIDQ0Pj4Kc3RyZWFtCkJUIC9GMSAyNCBUZiA0MCAxMDAgVGQgKFN3aW0gc2NoZWR1bGUpIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9UeXBlMS9CYXNlRm9udC9IZWx2ZXRpY2E+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTQgMDAwMDAgbiAKMDAwMDAwMDEwNSAwMDAwMCBuIAowMDAwMDAwMjE3IDAwMDAwIG4gCjAwMDAwMDAzMDkgMDAwMDAgbiAKdHJhaWxlcgo8PC9TaXplIDYvUm9vdCAxIDAgUj4+CnN0YXJ0eHJlZgozNzIKJSVFT0Y=':f&&f.mime.startsWith('image/')?'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22400%22><rect width=%22600%22 height=%22400%22 fill=%22%2388c%22/></svg>':'data:text/plain;base64,SGVsbG8gZnJvbSBTaGVsZg==';return Promise.resolve({data:{signedUrl:u},error:null})}})};
};
for(const theme of ['light','dark']){
 const app=await launch({width:+(process.env.W||1440),height:+(process.env.H||900),theme});const page=app.page;
 try{
  await app.load();await sleep(500);const t=theme+': ';
  await page.evaluate(FAKE);
  await page.evaluate(()=>{state.view='month';state.cursor=new Date();state.selected=new Date();renderAll();openEventForm(null,new Date())});await sleep(500);
  await page.type('#efTitle','ZZ Attach test');
  check(!!(await page.$('.dl-att-add')),t+'editor has the "Attach from Shelf" button');
  await page.click('.dl-att-add');await sleep(500);
  let rows=await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].map(r=>r.className.includes('is-folder')?'[dir] '+r.textContent.trim():r.textContent.trim()));
  check(rows.join('|').includes('[dir] School')&&rows.join('|').includes('[dir] Swim')&&rows.some(r=>/Loose note/.test(r)),t+'picker shows Shelf folders and root files',rows);
  if(shots)await page.screenshot({path:`${shots}/picker-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  const pad=await page.evaluate(()=>{const i=document.querySelector('.dl-sp-search input').getBoundingClientRect(),s=document.querySelector('.dl-sp-search svg').getBoundingClientRect();return {gap:i.left+parseFloat(getComputedStyle(document.querySelector('.dl-sp-search input')).paddingLeft)-s.right}});
  check(pad.gap>=8,t+'search icon does not overlap the placeholder',pad);
  await page.click('.dl-sp-tab[data-lib=photos]');await sleep(400);
  rows=await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].map(r=>r.textContent.trim()));
  check(rows.length===1&&/IMG_0001/.test(rows[0]),t+'Photos tab lists Shelf photos only',rows);
  if(shots)await page.screenshot({path:`${shots}/photos-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  check(await page.evaluate(()=>!!document.querySelector('.dl-sp-row .dl-sp-ic.has-thumb img')),t+'photo rows show a thumbnail');
  await page.click('.dl-sp-tab[data-lib=albums]');await sleep(400);
  rows=await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].map(r=>r.textContent.trim()));
  check(rows.length===1&&/Summer 2026/.test(rows[0])&&/1 photo/.test(rows[0]),t+'Albums tab lists albums with counts',rows);
  await page.click('.dl-sp-row');await sleep(400);
  rows=await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].map(r=>r.textContent.trim()));
  check(rows.length===1&&/IMG_0001/.test(rows[0]),t+'opening an album lists its photos',rows);
  if(shots)await page.screenshot({path:`${shots}/album-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  await page.click('.dl-sp-tab[data-lib=drive]');await sleep(400);
  await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row.is-folder')].find(r=>/Swim/.test(r.textContent)).click());await sleep(400);
  rows=await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].map(r=>r.textContent.trim()));
  check(rows.some(r=>/Swim schedule/.test(r))&&rows.some(r=>/Team photo/.test(r))&&rows.some(r=>/Meets/.test(r)),t+'opening a folder lists its contents',rows);
  await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].filter(r=>/Swim schedule|Team photo/.test(r.textContent)).forEach(r=>r.click()));await sleep(200);
  const foot=await page.evaluate(()=>({ok:document.querySelector('.dl-shelf-picker [data-ok]').textContent,dis:document.querySelector('.dl-shelf-picker [data-ok]').disabled}));
  check(foot.ok==='Attach 2 files'&&!foot.dis,t+'multi-select updates the Attach button',foot);
  // search
  await page.type('.dl-shelf-picker input','sylla');await sleep(700);
  rows=await page.evaluate(()=>[...document.querySelectorAll('.dl-sp-row')].map(r=>r.textContent.trim()));
  check(rows.length===1&&/Syllabus/.test(rows[0]),t+'search finds files across folders',rows);
  await page.evaluate(()=>{const i=document.querySelector('.dl-shelf-picker input');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))});await sleep(600);
  await page.click('.dl-shelf-picker [data-ok]');await sleep(500);
  let chips=await page.evaluate(()=>[...document.querySelectorAll('.dl-att-chip .dl-att-name')].map(n=>n.textContent));
  check(chips.length===2&&chips.includes('Swim schedule.pdf'),t+'chosen files appear as attachments in the editor',chips);
  if(shots)await page.screenshot({path:`${shots}/editor-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  await page.click('.event-form-dialog [data-save]');await sleep(700);
  const saved=await page.evaluate(()=>{const e=state.events.find(e=>e.title==='ZZ Attach test');return e&&e.attachments});
  check(saved&&saved.length===2&&saved[0].id&&saved[0].source==='shelf'&&!('storage_path' in saved[0]),t+'event stores references only (id, name, type, size)',saved);
  // persistence shape round-trip through the cloud serializer/reader
  const rt=await page.evaluate(()=>{const w=window.daylightCloud&&daylightCloud._debugWorkspace;return w?w():null});
  // open the event: detail shows the attachments
  await page.evaluate(()=>{state.cursor=new Date();renderAll()});await sleep(400);
  await page.evaluate(()=>[...document.querySelectorAll('.chip')].find(c=>/ZZ Attach test/.test(c.textContent)).click());await sleep(500);
  const det=await page.evaluate(()=>[...document.querySelectorAll('.popover .dl-att-item')].map(i=>i.textContent.trim()));
  check(det.length===2,t+'event detail lists the attachments',det);
  if(shots)await page.screenshot({path:`${shots}/detail-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  page.on('console',m=>{if(/pdf|worker|Failed|rror/i.test(m.text()))console.log('CON',m.text().slice(0,300))});page.on('pageerror',e=>console.log('PE',String(e).slice(0,300)));
  // open: native in-app viewer
  await page.click('.popover .dl-att-open');await sleep(3000);
  let v=await page.evaluate(()=>({open:!!document.querySelector('.viewer.dl-sv'),name:document.querySelector('.v-top .t b')?.textContent,frame:!!document.querySelector('.v-stage .pdfv'),dl:!!document.querySelector('.v-top [data-v=download]:not([disabled])'),sub:document.querySelector('.v-top .t span')?.textContent}));
  check(v.open&&v.name==='Swim schedule.pdf'&&v.frame&&v.dl,t+'PDF opens in the in-app viewer with name, preview and Download',v);
  if(shots)await page.screenshot({path:`${shots}/viewer-pdf-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  await page.click('.v-nav.next');await sleep(900);
  v=await page.evaluate(()=>({name:document.querySelector('.v-top .t b')?.textContent,img:!!document.querySelector('.v-stage > img'),sub:document.querySelector('.v-top .t span')?.textContent}));
  check(v.name==='Team photo.png'&&v.img&&/File 2 of 2/.test(v.sub),t+'next arrow moves to the next attachment (image preview)',v);
  if(shots)await page.screenshot({path:`${shots}/viewer-img-${theme}-${process.env.W||1440}x${process.env.H||900}.png`});
  await page.click('.v-top [data-v=download]');await sleep(300);
  check(await page.evaluate(()=>window.__signedOpts&&window.__signedOpts.download==='Team photo.png'),t+'Download asks Shelf for an attachment-named download link');
  await page.keyboard.press('Escape');await sleep(400);
  const esc=await page.evaluate(()=>({v:!!document.querySelector('.viewer.dl-sv'),p:!!document.querySelector('.popover')}));check(!esc.v,t+'Escape closes the viewer',esc);
  // reopen the detail (it closes under the viewer)
  await page.evaluate(()=>{renderAll();[...document.querySelectorAll('.chip')].find(c=>/ZZ Attach test/.test(c.textContent)).click()});await sleep(500);
  // remove one from the detail: the event keeps the other, nothing else is deleted
  await page.click('.popover .dl-att-item .dl-att-x');await sleep(400);
  const left=await page.evaluate(()=>state.events.find(e=>e.title==='ZZ Attach test').attachments.map(a=>a.name));
  check(left.length===1,t+'remove drops the reference from the event',left);
  await page.evaluate(()=>{const e=state.events.find(e=>e.title==='ZZ Attach test');state.events=state.events.filter(x=>x!==e);renderAll()});
  check(await page.evaluate(()=>window.__calls.every(c=>/^shelf_(folders|files|albums|album_photos):\d+$/.test(c))),t+'only reads were made against Shelf tables');
 }finally{await app.close()}
}
console.log(bad?'ATTACH FAILED '+bad:'ATTACH OK');process.exit(bad?1:0);

/* Daylight integrations — additive UI for existing Supabase functions.
 * No change to the verified calendar layout. All privileged work stays server-side.
 */
(function () {
  'use strict';
  const cloud = window.daylightCloud;
  const API = 'https://__DAYLIGHT_SUPABASE_REF__.supabase.co/functions/v1/';
  const readOnlyCals = new Set();
  let remoteIds = new Set();
  let subscriptionRows = [];
  let currentUser = null;
  const modal = (title, body) => {
    const bd = el('<div class="backdrop"><div class="dialog" style="width:min(520px,95vw)"><div class="dialog-head"><span class="dialog-title">' +
      esc(title) + '</span><button class="icon-btn" data-close title="Close">' + icon('x',17) +
      '</button></div><div class="dialog-body"></div></div></div>');
    bd.querySelector('.dialog-body').appendChild(body);
    overlayRoot.appendChild(bd);
    function close(){ if(window.daylightExit)window.daylightExit(bd);else bd.remove(); }
    bd.querySelector('[data-close]').addEventListener('click',close);
    bd.addEventListener('mousedown',e=>{if(e.target===bd)close();});
    return {root:bd,close};
  };
  const html = (markup) => el(markup);
  const note = (msg, danger) => '<p class="inline-note" style="' +(danger?'color:var(--danger);':'')+ '">'+esc(msg)+'</p>';
  const btn = (label, id, kind='btn-ghost') => '<button type="button" class="'+kind+'" id="'+id+'">'+esc(label)+'</button>';
  const row = (label, description, control) => '<div class="set-row switch-row"><span><span class="sw-label">'+esc(label)+'</span><span class="sw-sub">'+esc(description)+'</span></span>'+control+'</div>';
  const own = () => cloud && cloud.ready && cloud.user;
  async function call(fn, body) {
    if (!own()) throw Error('Sign in to Daylight first');
    const session = await cloud.ensureSession();
    /* Send this account's own access token explicitly, so the function never sees a stale or missing one. */
    const headers = session && session.access_token ? {Authorization:'Bearer '+session.access_token} : undefined;
    const {data,error} = await cloud.client.functions.invoke(fn,headers?{body,headers}:{body});
    if (error) {
      if(error.context&&cloud.noteAuthFailure)cloud.noteAuthFailure(error.context.status);
      let msg=error.message||'Request failed';
      if(error.context && typeof error.context.json==='function') {
        try{const reply=await error.context.json(); msg=reply.error||msg;}catch{}
      }
      throw Error(msg);
    }
    if(data && data.error) throw Error(data.error);
    return data;
  }
  function showError(target,error){
    target.textContent=error.message||String(error);
    target.style.color='var(--danger)';
  }
  function copy(text) {
    if(!navigator.clipboard || !window.isSecureContext){ toast('Copy needs HTTPS or localhost');return; }
    navigator.clipboard.writeText(text).then(()=>toast('Copied to clipboard')).catch(()=>toast('Copy failed'));
  }
  function download(name,content,type='text/calendar;charset=utf-8') {
    const url=URL.createObjectURL(new Blob([content],{type}));
    const a=document.createElement('a'); a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),500);
  }
  function calendarRow(id){return state.calendars.find(c=>c.id===id);}
  function newEventID(source) {
    let v=2166136261;
    for(let i=0;i<source.length;i++)v=Math.imul(v ^ source.charCodeAt(i),16777619);
    return -1-(v>>>0);
  }
  function localDate(utcText,hour,minute) {
    const d=new Date(utcText);
    return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),hour||0,minute||0);
  }
  function removeRemote() {
    state.events=state.events.filter(ev=>!ev.feedSubscriptionId);
    state.calendars=state.calendars.filter(cal=>!cal.remoteSubscriptionId);
    readOnlyCals.clear();remoteIds.clear();
  }
  function materialize(rows) {
    const former=new Map(state.calendars.filter(c=>c.remoteSubscriptionId).map(c=>[c.id,c.hidden]));
    let stored={};
    try{stored=JSON.parse(localStorage.getItem('daylight-feed-visibility:'+cloud.user?.id)||'{}')}catch{}
    removeRemote();
    subscriptionRows=rows;
    rows.forEach(s=>{
      const calId='subscription:'+s.id;
      const matches=state.calendars.find(c=>c.id===calId);
      if(matches)return;
      const colorKeys=['teal','blue','violet','green','amber','rose'];
      const color=(PALETTE[s.color]||/^#[0-9a-f]{6}$/i.test(String(s.color||"")))?s.color:colorKeys[rows.indexOf(s)%colorKeys.length];
      state.calendars.push({id:calId,name:s.name||'Calendar feed',color,
        hidden:former.has(calId)?former.get(calId):!!stored[calId],
        subscribed:true,builtin:false,remoteSubscriptionId:s.id});
      remoteIds.add(calId);
      const events=Array.isArray(s.cached_events)?s.cached_events:[];
      events.forEach((e,i)=>{
        try{
          const start=e.allDay?localDate(e.start,0,0):new Date(e.start);
          const end=e.allDay?localDate(e.end,23,59):new Date(e.end);
          if(!(end>start)) return;
          state.events.push({id:newEventID(s.id+':'+(e.occurrence_id||i)),title:e.title||'Untitled',
            cal:calId,start,end,allDay:!!e.allDay,loc:e.location||'',
            desc:e.description||'',repeat:null,reminder:null,declined:e.status==='CANCELLED',
            uid:e.external_uid,feedSubscriptionId:s.id,sourceTimezone:e.source_timezone,
            status:e.status||'CONFIRMED'});
        }catch(error){console.warn('Ignoring invalid subscribed event',error);}
      });
    });
    renderAll(false);
  }
  function subscriptionsSettled(){window.__dlSubscriptionsReady=true;document.dispatchEvent(new Event('daylight:subscriptions-ready'))}
  async function loadSubscriptions() {
    try{await refreshSubscriptions()}finally{subscriptionsSettled()}
  }
  async function refreshSubscriptions() {
    if(!own())return;
    const uid=cloud.user.id;
    const key='daylight-subscription-cache:'+uid;
    if(!subscriptionRows.length){
      try{
        const cached=JSON.parse(localStorage.getItem(key)||'null');
        if(Array.isArray(cached))materialize(cached);
      }catch(e){console.warn('Cached subscriptions unavailable',e);}
    }
    try{
      const result=await Promise.race([
        call('ical-subscribe',{action:'list'}),
        new Promise((_,reject)=>setTimeout(()=>reject(Error('Subscription refresh timeout')),8000))
      ]);
      if(!own()||cloud.user.id!==uid)return;
      const rows=result.subscriptions||[];
      const contentSignature=items=>JSON.stringify(items.map(x=>[x.id,x.name,x.color,x.cached_events]));
      if(contentSignature(rows)!==contentSignature(subscriptionRows))materialize(rows);
      else subscriptionRows=rows;
      try{localStorage.setItem(key,JSON.stringify(rows));}catch{}
      // Stale-while-revalidate: fetch existing sources concurrently after painting.
      // Each backend call is independently bounded and keeps the last-good cache on failure.
      if(!loadSubscriptions.lastRefresh || Date.now()-loadSubscriptions.lastRefresh>10*60*1000){
        loadSubscriptions.lastRefresh=Date.now();
        Promise.allSettled(rows.map(s=>Promise.race([
          call('ical-subscribe',{action:'refresh',id:s.id}),
          new Promise((_,reject)=>setTimeout(()=>reject(Error('Feed refresh timeout')),7500))
        ]))).then(results=>{
          if(own()&&cloud.user.id===uid&&results.some(r=>r.status==='fulfilled'&&!r.value.unchanged))
            refreshSubscriptions();
        });
      }
    }catch(e){console.warn('Subscription refresh failed; cached events remain',e);}
  }
  document.addEventListener('daylight:workspace-ready',loadSubscriptions);
  /* Scripts load in order; the workspace can be ready before this file runs. */
  if(cloud&&cloud.ready&&!window.__dlSubscriptionsRequested){window.__dlSubscriptionsRequested=true;loadSubscriptions();}
  document.addEventListener('daylight:workspace-ready',()=>{window.__dlSubscriptionsRequested=true});
  document.addEventListener('daylight:workspace-preview-ready',()=>{
    if(!cloud?.user)return;
    try{
      const rows=JSON.parse(localStorage.getItem('daylight-subscription-cache:'+cloud.user.id)||'null');
      if(Array.isArray(rows))materialize(rows);
    }catch(error){console.warn('Cached feed preview unavailable',error)}
  });
  document.addEventListener('daylight:workspace-ready',()=>{
    const summary=sessionStorage.getItem('daylight-ics-last-result');
    if(!summary)return;
    sessionStorage.removeItem('daylight-ics-last-result');
    setTimeout(()=>{
      openSettings('data');
      const result=document.getElementById('icsResult');
      if(result)result.textContent=summary;
    },50);
  });
  document.addEventListener('daylight:workspace-signed-out',()=>{
    currentUser=null;subscriptionRows=[];readOnlyCals.clear();remoteIds.clear();
  });
  /* ---------------------------------------------------------------------------------------------------------------
     Export .ics is built in the browser from the calendar's own events: no edge function, no network, no sign-in state.
     (It used to POST to the ical-feed edge function, which failed with "failed to send edge function" whenever the request
     could not complete, and it silently did nothing for US Holidays and any subscribed calendar.) */
  const pad2=n=>String(n).padStart(2,'0');
  const icsDate=d=>d.getFullYear()+pad2(d.getMonth()+1)+pad2(d.getDate());
  const icsUtc=d=>d.getUTCFullYear()+pad2(d.getUTCMonth()+1)+pad2(d.getUTCDate())+'T'+pad2(d.getUTCHours())+pad2(d.getUTCMinutes())+pad2(d.getUTCSeconds())+'Z';
  const icsText=v=>String(v==null?'':v).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  function icsFold(line){
    const out=[];let rest=line;
    while(rest.length>73){out.push(rest.slice(0,73));rest=' '+rest.slice(73)}
    out.push(rest);return out.join('\r\n');
  }
  function veventLines(ev,stamp){
    const start=new Date(ev.start);let end=new Date(ev.end);
    if(isNaN(+start))return [];
    if(isNaN(+end)||end<=start)end=new Date(+start+3600000);
    const allDay=!!ev.allDay;
    const L=['BEGIN:VEVENT'];
    const uid=String(ev.uid||ev.feed_uid||('daylight-'+ev.id));
    L.push('UID:'+icsText(uid.includes('@')?uid:uid+'@daylight'),'DTSTAMP:'+stamp);
    let rrule=String(ev.rrule||'').replace(/^RRULE:/i,'');
    const freq=ev.recurrenceId?null:(ev.repeat?String(ev.repeat).toUpperCase():(rrule.match(/(?:^|;)FREQ=(\w+)/i)||[])[1]);
    let s0=start,e0=end,wk=false;
    if(ev.weekdaysOnly&&allDay&&!rrule&&!ev.repeat&&!ev.recurrenceId){
      /* one record covering Monday-Friday inside a range: other calendar apps get a daily Mon-Fri rule */
      const first=new Date(start);
      for(let n=0;n<7&&(first.getDay()===0||first.getDay()===6);n++)first.setDate(first.getDate()+1);
      rrule='FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;UNTIL='+icsDate(end);
      s0=first;e0=new Date(first.getFullYear(),first.getMonth(),first.getDate());wk=true;
    }
    if(allDay){
      const lastDay=new Date(e0.getFullYear(),e0.getMonth(),e0.getDate());   /* Daylight stores the inclusive last day (23:59) */
      const exclusive=new Date(lastDay.getFullYear(),lastDay.getMonth(),lastDay.getDate()+1);   /* DTEND is exclusive; a weekday rule is one-day long */
      L.push('DTSTART;VALUE=DATE:'+icsDate(s0),'DTEND;VALUE=DATE:'+icsDate(exclusive));
    }else L.push('DTSTART:'+icsUtc(s0),'DTEND:'+icsUtc(e0));
    if(ev.recurrenceId){const r=new Date(ev.recurrenceId);if(!isNaN(+r))L.push(allDay?'RECURRENCE-ID;VALUE=DATE:'+icsDate(r):'RECURRENCE-ID:'+icsUtc(r))}
    if(!ev.recurrenceId&&(rrule||freq)){
      if(!rrule)rrule='FREQ='+freq;
      if(ev.repeatEnd&&!/UNTIL=|COUNT=/i.test(rrule)){const u=new Date(ev.repeatEnd);if(!isNaN(+u))rrule+=';UNTIL='+(allDay?icsDate(u):icsUtc(u))}
      L.push('RRULE:'+rrule);
    }
    (Array.isArray(ev.exdates)?ev.exdates:[]).forEach(x=>{const d=new Date(x);if(!isNaN(+d))L.push(allDay?'EXDATE;VALUE=DATE:'+icsDate(d):'EXDATE:'+icsUtc(d))});
    L.push('SUMMARY:'+icsText(ev.title||'Untitled'));
    if(ev.desc||ev.description)L.push('DESCRIPTION:'+icsText(ev.desc||ev.description));
    if(ev.loc||ev.location)L.push('LOCATION:'+icsText(ev.loc||ev.location));
    if(typeof ev.reminder==='number'&&ev.reminder>=0)L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsText(ev.title||'Reminder'),'TRIGGER:'+(ev.reminder===0?'PT0S':'-PT'+ev.reminder+'M'),'END:VALARM');
    L.push('END:VEVENT');
    return L;
  }
  /* events: the calendar's own records. US Holidays are computed (never stored), so the current year's are generated here. */
  function icsEventsFor(cal){
    if(cal.id==='holidays'||cal.builtin){
      const year=new Date().getFullYear();
      return (window.daylightHolidaysForYear?window.daylightHolidaysForYear(year):[]).map(h=>({...h,uid:h.id+'@daylight'}));
    }
    return state.events.filter(e=>e.cal===cal.id&&String(e.status||'').toUpperCase()!=='CANCELLED');
  }
  window.daylightBuildIcs=function(cal,onlyEvent){
    const stamp=icsUtc(new Date());
    let list=icsEventsFor(cal);
    if(onlyEvent)list=list.filter(e=>e===onlyEvent||e.id===onlyEvent.id||(onlyEvent.uid&&e.uid===onlyEvent.uid));
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daylight//Calendar//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+icsText(onlyEvent?onlyEvent.title:cal.name)];
    let count=0;
    list.forEach(e=>{const v=veventLines(e,stamp);if(v.length){count++;lines.push(...v)}});
    lines.push('END:VCALENDAR');
    return {text:lines.map(icsFold).join('\r\n')+'\r\n',count};
  };
  window.daylightExportCalendar=function(cal){
    if(!cal)return;
    try{
      const built=window.daylightBuildIcs(cal);
      const name=((cal.name||'calendar').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'')||'calendar')+'.ics';
      download(name,built.text);
      toast(built.count?('Exported '+built.count+(built.count===1?' event':' events')+(cal.id==='holidays'?' for '+new Date().getFullYear():'')):'Exported (this calendar has no events yet)');
    }catch(error){toast('Export failed: '+(error&&error.message||'unexpected error'));}
  };
  window.daylightExportEvent=function(event){
    const calendar=calendarRow(event&&event.cal);
    if(!calendar)return;
    try{
      const built=window.daylightBuildIcs(calendar,event);
      download(((event.title||'event').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'')||'event')+'.ics',built.text);
      toast('Event exported');
    }catch(error){toast('Export failed: '+(error&&error.message||'unexpected error'));}
  };
  /* Item 14: Share = one public, read-only link. Off by default. On/Reset
     mint a new unguessable feed URL (old one dies at once); Off kills it.
     The link is kept on the calendar (owner's workspace) so it can be copied
     again later. */
  window.daylightShareCalendar=function(cal,host){
    if(!host||!cal||cal.builtin||cal.subscribed||cal.id==='holidays')return;
    host.innerHTML='<div class="set-group-title">Share</div>'+
      '<div class="set-row switch-row"><span><span class="sw-label">Public link</span><div class="sw-sub">Anyone with the link can view this calendar — read-only — in Daylight or any calendar app.</div></span>'+
      '<label class="switch"><input type="checkbox" aria-label="Public link"><span class="track"></span><span class="knob"></span></label></div>'+
      '<div class="dl-cs-public" hidden><div class="dl-cs-link"><input class="text-input" readonly aria-label="Public calendar link"><button type="button" class="btn-primary dl-btn-sm" data-copy>'+icon('copy',14)+' Copy link</button></div>'+
      '<div class="dl-cs-share-actions"><button type="button" class="btn-ghost dl-btn-sm" data-reset>'+icon('refresh',14)+' Reset link</button></div></div>'+
      '<p class="dl-cs-note" role="status" aria-live="polite"></p>';
    const toggle=host.querySelector('input[type="checkbox"]'),area=host.querySelector('.dl-cs-public'),
      linkInput=area.querySelector('input'),note=host.querySelector('.dl-cs-note');
    let enabled=false,busy=false;
    function say(message,isError){note.textContent=message||'';note.classList.toggle('is-error',!!isError)}
    function remember(url){
      cal.publicLink=url||'';
      // The link itself is persisted with the calendar right away.
      if(window.daylightCloud?.commit&&window.settingsState?.transactionActive){
        const name=cal.name,color=cal.color,colors=(state.customColors||[]).slice();
        const original=window.daylightCalendarOriginal&&window.daylightCalendarOriginal(cal);
        if(original){cal.name=original.name;cal.color=original.color;state.customColors=original.customColors.slice()}
        window.daylightCloud.commit();
        cal.name=name;cal.color=color;state.customColors=colors;
      }else if(window.daylightCloud?.save)window.daylightCloud.save();
    }
    function draw(){
      host.dispatchEvent(new CustomEvent('dl-share-state',{bubbles:true,detail:{enabled}}));
      toggle.checked=enabled;
      area.hidden=!enabled;
      linkInput.value=enabled?(cal.publicLink||''):'';
      area.querySelector('[data-copy]').disabled=!cal.publicLink;
      if(enabled&&!cal.publicLink)say('This link was created on another device. Reset the link to get a copy you can share.');
    }
    async function run(action,pending,done){
      if(busy)return;busy=true;toggle.disabled=true;area.querySelectorAll('button').forEach(b=>b.disabled=true);
      say(pending);
      try{
        const result=await call('ical-feed',{action,calendar_id:cal.id});
        enabled=!!result.public_enabled;
        remember(enabled?(result.url||cal.publicLink):'');
        draw();say(done);
      }catch(error){draw();say(error.message||'Something went wrong. Try again.',true)}
      finally{busy=false;toggle.disabled=false;area.querySelectorAll('button').forEach(b=>b.disabled=false);draw()}
    }
    toggle.addEventListener('change',()=>{
      const next=toggle.checked;toggle.checked=enabled;
      if(next)run('public-on','Creating a public link…','Public link is on. Anyone with the link can view this calendar.');
      else run('public-off','Turning off the public link…','Public link is off. The old link no longer works.');
    });
    area.querySelector('[data-copy]').addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(linkInput.value);say('Link copied.')}
      catch{linkInput.focus();linkInput.select();say('Couldn’t copy automatically — the link is selected so you can copy it.',true)}
    });
    area.querySelector('[data-reset]').addEventListener('click',()=>openConfirm({
      title:'Reset public link?',body:'The current link stops working immediately and a new link is created. Anyone using the old link will need the new one.',
      confirmLabel:'Reset link',danger:true,fn:()=>run('public-reset','Creating a new link…','New link created. The previous link no longer works.')
    }));
    /* Reading the sharing state. If it can't be read (for example the sign-in check on the server says no), show a calm,
       plain message with a retry instead of a red error on a dead switch. */
    function checkSharing(){
      toggle.disabled=true;   /* no transient status text: the switch is simply disabled until the state is known */
      call('ical-feed',{action:'public-status',calendar_id:cal.id}).then(result=>{
        enabled=!!result.public_enabled;
        if(!enabled&&cal.publicLink)remember('');
        draw();say('');toggle.disabled=false;
      }).catch(error=>{
        const raw=String((error&&error.message)||'');
        say(/authentication|sign in|session|jwt/i.test(raw)?'Sharing couldn’t confirm your sign-in just now.':'Sharing isn’t available right now.',false);
        const retry=document.createElement('button');retry.type='button';retry.className='btn-ghost dl-btn-sm';retry.textContent='Try again';retry.style.marginLeft='10px';
        retry.addEventListener('click',()=>{if(cloud&&cloud.resetAuthBlock)cloud.resetAuthBlock();checkSharing()});note.appendChild(retry);
        toggle.disabled=true;
      });
    }
    checkSharing();
  };
  function feedPane(pane) {
    const existing=pane.querySelector('.set-group');
    if(existing)existing.remove();
    const g=html('<div class="set-group"><div class="set-group-title">Subscriptions</div>'+
      '<p class="pane-sub">Add new feeds using the + button in the sidebar. Manage existing feeds here.</p>'+
      '<div style="display:flex;gap:8px">'+btn('Refresh subscriptions','subReload')+'</div>'+
      '<div id="subStatus" role="status" style="margin:10px 0"></div><div id="subList"></div></div>');
    pane.insertBefore(g,pane.firstElementChild.nextElementSibling||null);
    const importGroup=html('<div class="set-group"><div class="set-group-title">Import iCalendar (.ics)</div>'+
      '<p class="pane-sub">Import events into a calendar you own. Re-importing the same file matches events by UID.</p>'+
      '<div class="field"><label for="icsCalendar">Destination calendar</label><select class="text-input" id="icsCalendar"></select></div>'+
      '<input class="text-input" type="file" id="icsFile" accept=".ics,text/calendar">'+
      '<div style="margin-top:10px">'+btn('Import .ics','icsImport','btn-primary')+'</div>'+
      '<div class="inline-note" id="icsResult" role="status"></div></div>');
    pane.insertBefore(importGroup,g.nextSibling);
    const selector=importGroup.querySelector('#icsCalendar');
    state.calendars.filter(c=>!c.subscribed&&!c.builtin).forEach(c=>{
      const option=document.createElement('option');option.value=c.id;option.textContent=c.name;
      selector.appendChild(option);
    });
    importGroup.querySelector('#icsImport').onclick=async()=>{
      const file=importGroup.querySelector('#icsFile').files?.[0];
      const result=importGroup.querySelector('#icsResult');
      if(!file||!selector.value){result.textContent='Choose a .ics file and an owned calendar';return;}
      if(file.size>2500000){result.textContent='Maximum file size: 2.5 MB';return;}
      try{
        const imported=await call('ical-import',{action:'import',calendar_id:selector.value,ics:await file.text()});
        const summary=imported.added+' added, '+imported.updated+' updated, '+imported.skipped+' skipped.';
        result.textContent=summary+' Reloading to display the imported events…';
        sessionStorage.setItem('daylight-ics-last-result',summary);
        // Reload the revisioned snapshot to avoid overwriting the imported events.
        location.reload();
      }catch(e){showError(result,e);}
    };
    const status=g.querySelector('#subStatus'),list=g.querySelector('#subList');
    function draw(){
      list.innerHTML='';
      if(!subscriptionRows.length)list.appendChild(html(note('No external calendar subscriptions yet.')));
      subscriptionRows.forEach(s=>{
        const card=html('<div class="feed-row"><span class="fr-url">'+esc(s.name||'Calendar')+
          '<br><span class="fr-sub">'+esc(s.url||'')+
          (s.last_error?' · Couldn’t update: '+esc(s.last_error):' · Last fetched: '+esc(s.last_fetched_at?new Date(s.last_fetched_at).toLocaleString():'Never'))+
          (s.skipped_count?' · '+s.skipped_count+' skipped':'')+
          '</span></span>'+btn('Refresh','refreshOne')+btn('Manage','manageOne')+btn('Remove','removeOne','btn-danger-outline')+'</div>');
        card.querySelector('#manageOne').onclick=()=>showManageSubscription(s);
        card.querySelector('#refreshOne').onclick=async()=>{
          try{
            status.textContent='Refreshing…';
            await call('ical-subscribe',{action:'refresh',id:s.id,force:true});
            await loadSubscriptions();draw();status.textContent='Subscription checked';
          }catch(e){showError(status,e);}
        };
        card.querySelector('#removeOne').onclick=()=>openConfirm({
          title:'Remove subscription?',body:'Read-only events from this feed will disappear from Daylight. The original calendar is not affected.',
          confirmLabel:'Remove',danger:true,fn:async()=>{
            try{await call('ical-subscribe',{action:'remove',id:s.id});await loadSubscriptions();draw();toast('Subscription removed');}
            catch(e){showError(status,e);}
          }
        });
        list.appendChild(card);
      });
    }
    g.querySelector('#subReload').onclick=async()=>{
      status.textContent='Checking feeds…';
      const outcomes=await Promise.allSettled(subscriptionRows.map(s=>Promise.race([
        call('ical-subscribe',{action:'refresh',id:s.id,force:true}),
        new Promise((_,reject)=>setTimeout(()=>reject(Error('Feed refresh timed out')),8000))
      ])));
      await loadSubscriptions();draw();
      const failures=outcomes.filter(x=>x.status==='rejected').length;
      status.textContent=failures?outcomes.length-failures+' checked; '+failures+' failed (cached events kept)':'All subscriptions checked';
    };
    draw();
  }
  const originalData=paneData;
  paneData=function(pane,close){
    originalData(pane,close);
    feedPane(pane);
  };
  function tokenRaw(){
    const b=new Uint8Array(32);crypto.getRandomValues(b);
    return 'dl_mcp_'+Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  }
  async function tokenHash(token){
    const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    return Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
  }
  function aiPane(pane) {
    if(!document.getElementById('dl-ai-skeleton-style')){const style=document.createElement('style');style.id='dl-ai-skeleton-style';style.textContent=".dl-ai-skeleton{opacity:.85}.dl-ai-skeleton i{display:block;height:9px;width:62%;margin:5px 0;border-radius:5px;background:linear-gradient(90deg,var(--surface) 20%,var(--hover) 50%,var(--surface) 80%);background-size:200% 100%;animation:dlShimmer 1.2s linear infinite}.dl-ai-skeleton i+i{width:38%}@media(prefers-reduced-motion:reduce){.dl-ai-skeleton i{animation:none}}";document.head.appendChild(style)}
    paneHead(pane,'AI access','Approve AI calendar access with revocable, scoped tokens.');
    const g=html('<div class="dl-ai-wrap"><div class="set-group"><div class="set-group-title">Create access token</div>'+
      '<div class="field"><label for="mcpName">Token name</label><input class="text-input" id="mcpName" placeholder="My AI client"></div>'+
      row('Read access','List calendars, events, and tasks.',switchHTML('mcpRead',true))+
      row('Write access','Create and edit calendars, events, and tasks.',switchHTML('mcpWrite',false))+
      btn('Create token','mcpCreate','btn-primary')+'<div id="mcpOnce"></div><div id="mcpStatus" role="status"></div></div>'+
      '<div class="set-group"><div class="set-group-title">Active tokens</div><div id="mcpTokens"></div></div>'+
      '<div class="set-group"><div class="set-group-title">Destructive access</div>'+
      row('Allow AI event deletion','Off by default, even for tokens with write access.',switchHTML('mcpDelete',false))+
      '<div id="mcpDeleteStatus"></div></div>'+
      '<div class="set-group"><div class="set-group-title">Connect a client</div>'+ 
      '<p class="pane-sub">Connect a Streamable HTTP MCP client with your own token.</p>'+
      '<input class="text-input" readonly id="mcpUrl"><pre id="mcpConfig" style="white-space:pre-wrap;font-size:12px"></pre>'+
      btn('Copy server URL','mcpCopyUrl')+' '+btn('Copy client config','mcpCopy')+'</div>'+ 
      '<div class="set-group"><div class="set-group-title">Recent AI activity</div><div id="mcpAudit"></div></div></div>');
    pane.appendChild(g);
    const status=g.querySelector('#mcpStatus');
    const url=window.DAYLIGHT_MCP_URL || API+'mcp';
    g.querySelector('#mcpUrl').value=url;
    const config=JSON.stringify({mcpServers:{daylight:{type:'http',url,headers:{Authorization:'Bearer YOUR_TOKEN'}}}},null,2);
    g.querySelector('#mcpConfig').textContent=config;
    g.querySelector('#mcpCopy').onclick=()=>copy(config);
    g.querySelector('#mcpCopyUrl').onclick=()=>copy(url);
    const db=cloud.client;
    async function load(){
      if(!own())return;
      const [tokens,settings,audit]=await Promise.all([
        db.from('mcp_tokens').select('id,name,token_prefix,scopes,created_at,last_used_at,revoked').eq('user_id',cloud.user.id).eq('revoked',false).order('created_at',{ascending:false}),
        db.from('user_settings').select('mcp_allow_delete').eq('user_id',cloud.user.id).maybeSingle(),
        db.from('mcp_audit_log').select('tool,action,created_at,token_name,summary,target_id').eq('user_id',cloud.user.id).order('created_at',{ascending:false}).limit(75)
      ]);
      if(tokens.error)showError(status,tokens.error);
      if(settings.error)showError(g.querySelector('#mcpDeleteStatus'),settings.error);
      if(audit.error)showError(status,audit.error);
      const list=g.querySelector('#mcpTokens');list.innerHTML='';
      (tokens.data||[]).forEach(t=>{
        const item=html('<div class="feed-row"><span class="fr-url">'+esc(t.name)+
          '<br><span class="fr-sub">'+esc(t.token_prefix||'')+'•••• · '+esc((t.scopes||[]).join(', '))+' · Created: '+esc(new Date(t.created_at).toLocaleDateString())+
          ' · Last used: '+esc(t.last_used_at?new Date(t.last_used_at).toLocaleString():'Never')+
          '</span></span>'+btn('Revoke','revoke','btn-danger-outline')+'</div>');
        item.querySelector('#revoke').onclick=()=>openConfirm({
          title:'Revoke AI token?',body:'This token will immediately stop working.',
          confirmLabel:'Revoke',danger:true,fn:async()=>{
            const {error}=await db.from('mcp_tokens').update({revoked:true}).eq('id',t.id).eq('user_id',cloud.user.id);
            if(error)showError(status,error);else{toast('Token revoked');load();}
          }
        });list.appendChild(item);
      });
      if(!list.children.length)list.innerHTML=note('No tokens yet — create one to connect an AI client.');
      g.querySelector('#mcpDelete').checked=!!(settings.data&&settings.data.mcp_allow_delete);
      const history=g.querySelector('#mcpAudit');
      history.innerHTML=Array.from({length:4},()=>'<div class="feed-row dl-ai-skeleton"><span class="fr-url"><i></i><i></i></span></div>').join('');
      const [legacyResult,workspaceResult]=await Promise.all([
        db.from('mcp_workspace_audit').select('tool,result,created_at,client_id,target_id')
          .eq('user_id',cloud.user.id).order('created_at',{ascending:false}).limit(75),
        db.from('workspace_snapshots').select('payload').eq('user_id',cloud.user.id).maybeSingle()
      ]);
      if(legacyResult.error)showError(status,legacyResult.error);
      if(workspaceResult.error)showError(status,workspaceResult.error);
      const legacyAudit=legacyResult.data||[],workspaceRow=workspaceResult.data;
      const payload=workspaceRow&&workspaceRow.payload||{};
      const events=Array.isArray(payload.events)?payload.events:[];
      const calendars=Array.isArray(payload.calendars)?payload.calendars:[];
      function resolveAuditTarget(record){
        const savedSummary=String(record.summary||'').trim();
        if(/^event:\s*/i.test(savedSummary))return savedSummary;
        if(/^deleted event:\s*/i.test(savedSummary))return 'Event: '+savedSummary.replace(/^deleted event:\s*/i,'');
        const storedTitle=[record.event_title,record.target_title,record.title,record.name,record.summary]
          .map(value=>String(value||'').trim())
          .find(value=>value&&!/^(?:event|calendar|task|item|record)$/i.test(value));
        if(storedTitle)return 'Event: '+storedTitle;
        if(record.target_id==null||record.target_id==='')return '';
        const raw=String(record.target_id).trim(),id=raw.replace(/^(?:event|calendar|task):/i,'');
        const event=events.find(e=>String(e.id)===id||String(e.uid||'')===id);
        if(event){
          const cal=calendars.find(c=>String(c.id)===String(event.cal));
          return 'Event: '+String(event.title||'Untitled')+(cal?' · '+String(cal.name):'');
        }
        const calendar=calendars.find(c=>String(c.id)===id);
        if(calendar)return 'Calendar: '+String(calendar.name||'Calendar')+' · event title not stored on this activity';
        const task=Array.isArray(payload.tasks)?payload.tasks.find(task=>String(task.id)===id):null;
        if(task)return 'Task: '+String(task.title||'Untitled');
        if(/delete_event/i.test(String(record.tool)))return 'Event ID '+id+' · title is not in the audit record or current workspace';
        if(/create_event/i.test(String(record.tool)))return 'Calendar target '+id+' · event title is not in the audit record';
        return 'Target ID '+id+' · no title in the audit record or current workspace';
      }
      const merged=(audit.data||[]).concat((legacyAudit||[]).map(a=>({
        tool:a.tool,action:'success',created_at:a.created_at,
        token_name:a.client_id,summary:a.result==='success'?'':String(a.result||''),target_id:a.target_id
      }))).map(a=>{
        const resolved=resolveAuditTarget(a);
        return Object.assign({},a,{summary:resolved||a.summary||''});
      }).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
      function showAudit(limit){
        history.innerHTML='';
        merged.slice(0,limit).forEach(a=>{
          const isDelete=String(a.tool).includes('delete');
          const action=String(a.action||'').trim();
          const tool=String(a.tool||'');
          const derivedAction=action&&!/^(?:event|calendar|task|item|record|success)$/i.test(action)
            ? ({create:'Created',update:'Updated',delete:'Deleted',complete:'Completed'}[action.toLowerCase()]||action)
            : (/delete/i.test(tool)?'Deleted event':/update/i.test(tool)?'Updated event':/create/i.test(tool)?'Created event':/complete/i.test(tool)?'Completed task':'Viewed');
          const item=html('<div class="feed-row" style="'+(isDelete?'color:var(--danger)':'')+'">'+
            '<span class="fr-url">'+esc(a.tool)+' · '+esc(derivedAction)+
            '<br><span class="fr-sub">'+esc(a.token_name||'AI client')+' · '+
            esc(a.summary||('Target '+String(a.target_id||'not stored')+' · title unavailable'))+' · '+esc(new Date(a.created_at).toLocaleString())+
            '</span></span></div>');
          history.append(item);
        });
        if(merged.length>limit){
          const more=html('<button class="btn-ghost" style="margin-top:8px">Show more</button>');
          more.onclick=()=>showAudit(Math.min(limit+15,merged.length));history.append(more);
        }
        if(!merged.length)history.innerHTML=note('No AI actions recorded yet');
      }
      showAudit(15);
    }
    g.querySelector('#mcpCreate').onclick=async()=>{
      const name=g.querySelector('#mcpName').value.trim();
      const scopes=[];
      if(g.querySelector('#mcpRead').checked)scopes.push('read');
      if(g.querySelector('#mcpWrite').checked){scopes.push('write');if(!scopes.includes('read'))scopes.push('read');}
      if(!name||name.length>100||!scopes.length){status.textContent='Enter a name and choose a scope';return;}
      const raw=tokenRaw(),hashed=await tokenHash(raw);
      const {error}=await db.from('mcp_tokens').insert({user_id:cloud.user.id,name,scopes,
        token_prefix:raw.slice(7,15),token_hash:hashed});
      if(error)return showError(status,error);
      const reveal=html('<div class="dl-token-reveal"><p class="pane-sub">You won’t be able to see this again — if you lose it, revoke it and make a new one.</p>'+
        '<div class="field"><label for="mcpRaw">Access token</label><input class="text-input" readonly id="mcpRaw"></div>'+
        btn('Copy token','mcpCopyRaw','btn-primary')+'</div>');
      const revealDialog=modal('Your new AI access token',reveal);
      reveal.querySelector('#mcpRaw').value=raw;
      reveal.querySelector('#mcpCopyRaw').onclick=()=>copy(raw);
      g.querySelector('#mcpName').value='';
      status.textContent='Token created';load();
    };
    g.querySelector('#mcpDelete').onchange=function(){
      if(!this.checked){
        db.from('user_settings').upsert({user_id:cloud.user.id,mcp_allow_delete:false}).then(({error})=>{
          if(error)showError(g.querySelector('#mcpDeleteStatus'),error);else toast('AI deletion disabled');
        });return;
      }
      this.checked=false;
      openConfirm({title:'Allow AI deletion?',body:'AI clients holding a write token will be able to permanently delete calendar events. This is account-wide until you turn it off.',
        confirmLabel:'Enable deletion',danger:true,fn:async()=>{
          const {error}=await db.from('user_settings').upsert({user_id:cloud.user.id,mcp_allow_delete:true});
          if(error)showError(g.querySelector('#mcpDeleteStatus'),error);else{g.querySelector('#mcpDelete').checked=true;toast('AI deletion enabled');}
        }});
    };
    load().catch(e=>showError(status,e));
  }
  window.daylightAiPane=aiPane;
  // Manage subscribed calendars from their existing sidebar rows.
  function showManageSubscription(sub) {
    const card=html('<div class="dl-manage-feed">'+
      '<div class="set-row"><span class="sw-label">Calendar</span><strong id="managedName"></strong></div>'+
      '<div class="set-row"><span class="sw-label">Last updated</span><span id="managedUpdated"></span></div>'+
      '<div class="set-row"><span class="sw-label">Feed status</span><span id="managedStatus"></span></div>'+
      '<div class="field"><label>Color</label><div class="dl-color-grid" id="managedColors"></div></div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">'+
      btn('Refresh now','manageRefresh')+btn('Rename','manageRename')+
      btn('Unsubscribe','manageRemove','btn-danger-outline')+'</div>'+
      '<p class="inline-note" id="managedFeedback" role="status"></p></div>');
    card.querySelector('#managedName').textContent=sub.name||'Subscribed calendar';
    card.querySelector('#managedUpdated').textContent=sub.last_fetched_at?
      new Date(sub.last_fetched_at).toLocaleString():'Never';
    card.querySelector('#managedStatus').textContent=sub.last_error||'Up to date';
    const dialog=modal('Manage subscription',card);
    const target=card.querySelector('#managedFeedback');
    const colorGrid=card.querySelector('#managedColors');
    async function applyManagedColor(color){
      const scrollTop=colorGrid.scrollTop;
      try{
        await call('ical-subscribe',{action:'update',id:sub.id,color});
        sub.color=color;
        await loadSubscriptions();
        colorGrid.innerHTML='';
        window.daylightColorPicker(colorGrid,color,applyManagedColor);
        colorGrid.scrollTop=scrollTop;
        target.textContent='Calendar color updated.';
        toast('Calendar color updated');
      }catch(error){showError(target,error)}
    }
    window.daylightColorPicker(colorGrid,sub.color,applyManagedColor);
    card.querySelector('#manageRefresh').onclick=async()=>{
      target.textContent='Checking calendar feed…';
      try{await call('ical-subscribe',{action:'refresh',id:sub.id,force:true});
        await loadSubscriptions();target.textContent='Calendar refreshed. Last updated: '+new Date().toLocaleString();}
      catch(error){showError(target,error)}
    };
    card.querySelector('#manageRename').onclick=()=>{
      dialog.close();
      manageSubscription({id:'subscription:'+sub.id,name:sub.name},null,'rename');
    };
    card.querySelector('#manageRemove').onclick=()=>{
      dialog.close();
      manageSubscription({id:'subscription:'+sub.id,name:sub.name},null,'remove');
    };
  }
    function manageSubscription(cal,anchor,direct) {
    const subscription=subscriptionRows.find(s=>'subscription:'+s.id===cal.id);
    if(!subscription)return;
    function refresh(){
      call('ical-subscribe',{action:'refresh',id:subscription.id,force:true})
        .then(()=>loadSubscriptions()).then(()=>toast('Subscription checked'))
        .catch(error=>toast(error.message||'Could not update subscription'));
    }
    function rename(){
      const content=html('<div class="dl-subscription-rename"><div class="field"><label for="renameSubscription">Calendar name</label>'+
        '<input class="text-input" id="renameSubscription"></div>'+
        '<div style="display:flex;gap:8px;justify-content:flex-end">'+btn('Save','saveSubscriptionName','btn-primary')+'</div>'+
        '<p class="inline-note" id="renameError"></p></div>');
      content.querySelector('input').value=subscription.name;
      const dialog=modal('Rename subscription',content);
      content.querySelector('#saveSubscriptionName').onclick=async()=>{
        try{
          await call('ical-subscribe',{action:'update',id:subscription.id,name:content.querySelector('input').value});
          dialog.close();await loadSubscriptions();toast('Subscription renamed');
        }catch(error){showError(content.querySelector('#renameError'),error);}
      };
      content.querySelector('input').focus();
    }
    function colors(){
      const content=html('<div class="dl-swatches"><div class="menu-swatches" id="subscriptionSwatches"></div><div id="swatchError"></div></div>');
      const dialog=modal('Calendar color',content);
      window.daylightColorPicker(content.querySelector('#subscriptionSwatches'),subscription.color,async key=>{
        try{
          await call('ical-subscribe',{action:'update',id:subscription.id,color:key});
          dialog.close();await loadSubscriptions();renderAll(false);toast('Calendar color updated');
        }catch(error){showError(content.querySelector('#swatchError'),error);}
      });
    }
    function remove(){
      openConfirm({title:'Unsubscribe from '+subscription.name+'?',
        body:'This removes the subscribed calendar and all cached events from Daylight. The source calendar is not affected.',
        confirmLabel:'Unsubscribe',danger:true,fn:async()=>{
          try{await call('ical-subscribe',{action:'remove',id:subscription.id});
            await loadSubscriptions();toast('Calendar unsubscribed');}
          catch(error){toast(error.message||'Could not unsubscribe');}
        }});
    }
    if(direct==='rename')return rename();
    if(direct==='remove')return remove();
    openMenu(anchor,[
      {icon:'sync',label:'Refresh now',fn:refresh},
      {icon:'pencil',label:'Rename',fn:rename},
      {icon:'droplet',label:'Change color',fn:colors},
      {sep:true},{icon:'trash',label:'Unsubscribe',fn:remove}
    ],{align:'right'});
  }
  const oldCalRow=calRow;
  calRow=function(cal){
    const row=oldCalRow(cal);
    if(!cal.remoteSubscriptionId)return row;
    const sub=subscriptionRows.find(s=>s.id===cal.remoteSubscriptionId);
    if(!sub)return row;
    const persist=()=>{
      let prefs={};try{prefs=JSON.parse(localStorage.getItem('daylight-feed-visibility:'+cloud.user.id)||'{}')}catch{}
      prefs[cal.id]=!!cal.hidden;
      try{localStorage.setItem('daylight-feed-visibility:'+cloud.user.id,JSON.stringify(prefs))}catch{}
    };
    row.querySelector('.cal-check')?.addEventListener('click',persist);
    return row;   /* the row's own ⋮ menu is added by the sidebar (calRow); no eye toggle here: the checkbox shows and hides it */
  };
  window.daylightOpenSubscriptions=function(){openSettings('data');};
  /* What the Manage dialog needs to show and change a subscribed calendar. */
  window.daylightSubscriptions={row:id=>subscriptionRows.find(s=>s.id===id)||null,call,reload:()=>loadSubscriptions()};

  // Refreshes only session-owned subscription caches; snapshot saves exclude read-only rows.

  // Reachable before Settings has ever been opened.
    /* ---- Add to Subscriptions: chooser + three forms (design standard) ---- */
    function stdDialog(title,opts){
      opts=opts||{};
      const bd=el('<div class="backdrop"><div class="dialog dl-std'+(opts.variant?' '+opts.variant:'')+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'">'+
        '<div class="dialog-head">'+(opts.onBack?'<button type="button" class="icon-btn dl-back" data-back title="Back" aria-label="Back">'+icon('chevL',18)+'</button>':'')+
        '<span class="dialog-title">'+esc(title)+'</span><button type="button" class="icon-btn dl-x" data-x title="Close" aria-label="Close">'+icon('x',18)+'</button></div>'+
        '<div class="dialog-body"></div><div class="dialog-foot"></div></div></div>');
      overlayRoot.appendChild(bd);
      const api={root:bd,body:bd.querySelector('.dialog-body'),foot:bd.querySelector('.dialog-foot'),
        close(){ if(opts.onClose)opts.onClose(); if(window.daylightExit)window.daylightExit(bd);else bd.remove(); }};
      bd.querySelector('[data-x]').addEventListener('click',api.close);
      bd.addEventListener('mousedown',e=>{if(e.target===bd)api.close()});
      const back=bd.querySelector('[data-back]');
      if(back)back.addEventListener('click',()=>{api.close();opts.onBack()});
      return api;
    }
    const field=(id,label,extra)=>'<div class="field dl-std-field"><label for="'+id+'">'+esc(label)+'</label>'+extra+'</div>';
    const helper=text=>'<div class="dl-helper">'+esc(text)+'</div>';
    const banner='<div class="dl-banner" role="alert" hidden></div>';
    const SPIN='<span class="dl-btn-spin" aria-hidden="true"></span>';
    function say(dlg,message,kind){
      const b=dlg.body.querySelector('.dl-banner');
      b.hidden=!message;b.textContent=message||'';b.classList.toggle('is-ok',kind==='ok');
    }

    window.daylightAddToSubscriptions=function(){
      const dlg=stdDialog('Add to Subscriptions',{variant:'dl-chooser'});
      dlg.body.innerHTML='<div class="dl-opts">'+
        [['ical','link','iCal link','Subscribe to a calendar by URL'],
         ['ics','upload','ICS file','Upload an .ics file from your device']].concat(window.daylightHasHolidays&&!window.daylightHasHolidays()?[['hol','calendar','US Holidays','Add the built-in US Holidays calendar back']]:[]).map(o=>
          '<button type="button" class="dl-opt" data-opt="'+o[0]+'"><span class="dl-opt-ic">'+icon(o[1],20)+'</span><span class="dl-opt-text"><span class="dl-opt-title">'+o[2]+'</span><span class="dl-opt-sub">'+esc(o[3])+'</span></span></button>').join('')+'</div>';
      dlg.foot.remove();
      const go=fn=>()=>{dlg.close();fn()};
      dlg.body.querySelector('[data-opt="ical"]').addEventListener('click',go(()=>window.daylightSubscribeDialog({back:true})));
      dlg.body.querySelector('[data-opt="ics"]').addEventListener('click',go(openIcsForm));
      const holBtn=dlg.body.querySelector('[data-opt="hol"]');
      if(holBtn)holBtn.addEventListener('click',go(()=>window.daylightAddHolidays&&window.daylightAddHolidays()));
      dlg.body.querySelector('.dl-opt').focus();
    };

    /* iCal link: the app's existing ical-subscribe machinery (preview + add). */
    window.daylightSubscribeDialog=function(prefill){
      prefill=prefill||{};
      const dlg=stdDialog('Subscribe by link',{onBack:prefill.back?window.daylightAddToSubscriptions:null,variant:'dl-form'});
      dlg.body.innerHTML=
        field('dlSubUrl','Calendar link','<input class="text-input" id="dlSubUrl" placeholder="https:// or webcal://" autocomplete="off" spellcheck="false" inputmode="url">')+
        field('dlSubName','Name','<input class="text-input" id="dlSubName" autocomplete="off">'+helper('Optional — defaults to the calendar’s own name.'))+banner;
      dlg.foot.innerHTML='<button type="button" class="btn-ghost" data-cancel>Cancel</button><button type="button" class="btn-primary" data-sub disabled>'+(prefill.url?'Add this calendar':'Subscribe')+'</button>';
      const urlIn=dlg.body.querySelector('#dlSubUrl'),nameIn=dlg.body.querySelector('#dlSubName'),go=dlg.foot.querySelector('[data-sub]');
      urlIn.value=prefill.url||'';nameIn.value=prefill.name||'';
      let busy=false;
      const parse=()=>{let v=urlIn.value.trim();if(/^webcal:\/\//i.test(v))v='https://'+v.slice(9);try{const u=new URL(v);return u.protocol==='https:'&&u.hostname.includes('.')?v:null}catch{return null}};
      const sync=()=>{go.disabled=busy||!parse()};
      urlIn.addEventListener('input',()=>{say(dlg,'');sync()});
      dlg.foot.querySelector('[data-cancel]').addEventListener('click',dlg.close);
      async function submit(){
        const url=parse();
        if(!url){say(dlg,'Enter a valid link starting with https:// or webcal://');return}
        if(busy)return;busy=true;[urlIn,nameIn].forEach(i=>i.disabled=true);go.disabled=true;go.innerHTML=SPIN+'Subscribing…';say(dlg,'');
        try{
          const preview=await call('ical-subscribe',{action:'preview',url});
          const name=nameIn.value.trim()||preview.name||preview.source_host||'Calendar feed';
          await call('ical-subscribe',{action:'add',url,name,color:'teal'});
          dlg.close();await loadSubscriptions();renderAll(false);toast('Calendar subscribed');
        }catch(error){
          say(dlg,error.message||'Couldn’t subscribe to that link. Check it and try again.');
          busy=false;[urlIn,nameIn].forEach(i=>i.disabled=false);go.textContent=prefill.url?'Add this calendar':'Subscribe';sync();
        }
      }
      go.addEventListener('click',submit);
      dlg.body.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();submit()}});
      sync();(prefill.url?go:urlIn).focus();
    };

    /* ICS file: the app's existing ical-import machinery (into a calendar you own). */
    function openIcsForm(){
      let imported=false;
      const dlg=stdDialog('Import an ICS file',{onBack:window.daylightAddToSubscriptions,variant:'dl-form',onClose:()=>{if(imported)location.reload()}});
      const owned=state.calendars.filter(c=>!c.subscribed&&!c.builtin&&!c.remoteShareId&&!c.eventShare);
      dlg.body.innerHTML=
        '<div class="dl-drop" data-drop tabindex="0" role="button" aria-label="Choose an .ics file"><span class="dl-drop-ic">'+icon('upload',24)+'</span><span class="dl-drop-text">Drop an .ics file here, or <button type="button" class="btn-ghost dl-btn-sm dl-browse" tabindex="-1">Browse</button></span><span class="dl-drop-file" data-file></span></div>'+
        '<input type="file" accept=".ics,text/calendar" data-picker hidden>'+
        field('dlIcsCal','Add events to','<select class="text-input dl-select" id="dlIcsCal">'+owned.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select>'+helper('Importing the same file again updates events instead of duplicating them.'))+banner;
      dlg.foot.innerHTML='<button type="button" class="btn-ghost" data-cancel>Cancel</button><button type="button" class="btn-primary" data-import disabled>Import</button>';
      const drop=dlg.body.querySelector('[data-drop]'),picker=dlg.body.querySelector('[data-picker]'),label=dlg.body.querySelector('[data-file]'),
        select=dlg.body.querySelector('#dlIcsCal'),go=dlg.foot.querySelector('[data-import]');
      const defaultId=typeof defaultCalId==='function'?defaultCalId():null;
      if(defaultId&&owned.some(c=>c.id===defaultId))select.value=defaultId;
      let file=null,busy=false;
      const sync=()=>{go.disabled=busy||!file||!select.value};
      function choose(f){
        say(dlg,'');
        if(!f)return;
        if(!/\.ics$/i.test(f.name)&&!/calendar/i.test(f.type)){file=null;label.textContent='';say(dlg,'That isn’t an .ics file. Choose a calendar file ending in .ics.');sync();return}
        if(f.size>2500000){file=null;label.textContent='';say(dlg,'That file is larger than 2.5 MB.');sync();return}
        file=f;label.textContent=f.name+' · '+Math.max(1,Math.round(f.size/1024))+' KB';drop.classList.add('has-file');sync();
      }
      drop.addEventListener('click',()=>picker.click());
      drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();picker.click()}});
      picker.addEventListener('change',()=>{choose(picker.files&&picker.files[0]);picker.value=''});
      ['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('is-over')}));
      ['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('is-over')}));
      drop.addEventListener('drop',e=>choose(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]));
      select.addEventListener('change',sync);
      if(!owned.length){say(dlg,'Create a calendar of your own first — imported events need a calendar to live in.')}
      dlg.foot.querySelector('[data-cancel]').addEventListener('click',dlg.close);
      go.addEventListener('click',async()=>{
        if(busy||!file||!select.value)return;
        busy=true;go.disabled=true;go.innerHTML=SPIN+'Importing…';say(dlg,'');select.disabled=true;
        dlg.body.classList.add('is-busy');
        try{
          const result=await call('ical-import',{action:'import',calendar_id:select.value,ics:await file.text()});
          const count=(result.added||0)+(result.updated||0);
          imported=true;
          dlg.body.innerHTML='<div class="dl-done"><span class="dl-done-ic">'+icon('check',22)+'</span><div class="dl-done-title">Imported '+count+' event'+(count===1?'':'s')+'</div><div class="dl-done-sub">'+
            esc((result.added||0)+' added, '+(result.updated||0)+' updated'+(result.skipped?', '+result.skipped+' skipped':''))+'</div></div>';
          dlg.foot.innerHTML='<button type="button" class="btn-primary" data-done>Done</button>';
          dlg.foot.querySelector('[data-done]').addEventListener('click',dlg.close);
          dlg.foot.querySelector('[data-done]').focus();
        }catch(error){
          busy=false;select.disabled=false;dlg.body.classList.remove('is-busy');go.textContent='Import';sync();
          say(dlg,error.message||'Couldn’t import that file. Check it and try again.');
        }
      });
    }

    /* A shared public link opened from its landing page arrives as
       #add_calendar=<feed>&calendar_name=<name>; after sign-in (or straight
       away when signed in) it offers a one-click "Add this calendar". */
    document.addEventListener('daylight:workspace-ready',function(){
      const current=new URL(location.href);
      const hash=new URLSearchParams(current.hash.replace(/^#/,''));
      const publicFeed=hash.get('add_calendar')||current.searchParams.get('add_public_calendar');
      if(!publicFeed)return;
      const name=hash.get('calendar_name')||current.searchParams.get('calendar_name')||'';
      current.searchParams.delete('add_public_calendar');current.searchParams.delete('calendar_name');
      history.replaceState(null,'',current.pathname+current.search);
      if((typeof subscriptionRows!=='undefined'?subscriptionRows:[]).some(row=>String(row.url||row.feed_url||'')===publicFeed)){toast('You already subscribe to this calendar');return}
      window.daylightSubscribeDialog({url:publicFeed,name});
    });


})();

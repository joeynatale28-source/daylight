/* Daylight cloud integration
 * Browser-only, Supabase Auth + per-user, revision-protected workspace persistence.
 * The publishable key is intentionally public; never add a service-role key here.
 * Original Daylight UI remains in daylight-calendar-ui-preview.html.
 */
(function () {
  'use strict';

  var URL = 'https://pqnhcxtbaadzchtfufit.supabase.co';
  var PUBLISHABLE_KEY = 'sb_publishable_EVGoFIpADuC6-F45xA6k7w_xefMOzvC';
  var client = window.supabase && window.supabase.createClient
    ? window.supabase.createClient(URL, PUBLISHABLE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, experimental: { passkey: true } }
      })
    : null;
  var user = null, revision = 0, hasRow = false, saving = false;
  var loading = true, recovery = /(?:^|[&#?])type=recovery(?:[&#&]|$)/.test(location.href);
  var lastSaved = '', saveTimer = null, saveAgain = false, sessionSequence = 0, conflict = false, workspaceRetryTimer = null;
  var lastStatus = '';
  var committedSerialized = null;
  var authBlockedUntil = 0;
  var signingInEmail = '';   /* set while credentials are being submitted: no other account's session may take over the page meanwhile */
  var warmShown = null; // what the cache render showed: {id, payload, name, avatar}
  // Per-user warm snapshot. Cached data is shown only after Supabase
  // authenticates the account, and it never changes the revision baseline.
  function cacheKey(id){return 'daylight-warm-workspace:'+id}
  /* Cached identity (name, email, photo URL) for the sidebar account block. Same
     lifetime rules as the other caches: per account, build-stamped, removed on sign-out. */
  function readIdentity(id){
    try{
      var who=JSON.parse(localStorage.getItem('daylight-identity:'+id)||'null');
      return who&&who.b===(window.__DL_BUILD||'dev')&&typeof who.n==='string'?who:null;
    }catch(e){return null}
  }
  function writeIdentity(){
    if(!user)return;
    try{
      localStorage.setItem('daylight-identity:'+user.id,JSON.stringify({b:window.__DL_BUILD||'dev',n:state.profileName||'',a:state.avatarUrl||'',e:user.email||''}));
    }catch(e){}
  }
  function cacheWorkspace(id,document,rev){
    try{
      const serialized=JSON.stringify({payload:document,revision:rev,build:window.__DL_BUILD||'dev'});
      if(serialized.length<3000000)localStorage.setItem(cacheKey(id),serialized);
    }catch(error){console.warn('Workspace cache unavailable',error)}
  }
  function warmWorkspace(account,seq){
    try{
      const raw=localStorage.getItem(cacheKey(account.id));
      if(!raw)return false;
      const entry=JSON.parse(raw);
      if(!entry||typeof entry.payload!=='object'||!Number.isFinite(Number(entry.revision)))return false;
      /* A cache written by a different build may have a different shape. */
      if(entry.build!==(window.__DL_BUILD||'dev'))return false;
      clearPreviewData();
      state.profileName=accountName(account);
      state.firstName=state.profileName.split(/\s+/)[0];
      readWorkspace(entry.payload);
      /* Name, email and photo come from the cached identity so the account
         block is final in this very render (no initials-then-photo swap). */
      var who=readIdentity(account.id);
      if(who){state.profileName=who.n||state.profileName;state.firstName=state.profileName.split(/\s+/)[0];if(typeof who.a==='string')state.avatarUrl=who.a;window.__dlIdentityEmail=who.e||account.email||'';}
      else if(account.email)window.__dlIdentityEmail=account.email;
      applyTheme();
      document.getElementById('authRoot').innerHTML='';
      document.getElementById('app').hidden=false;
      originalRenderAll(false);
      warmShown={id:account.id,payload:JSON.stringify(entry.payload),name:state.profileName,avatar:state.avatarUrl};
      /* The calendar is on screen from the cache: the page's shell spinner and
         canvas hold (cold loads only) must not stay up over it. */
      window.__dlFromCache=true;
      var shellSpinner=document.getElementById('dlWorkspaceLoading');
      if(shellSpinner)shellSpinner.remove();
      document.body.classList.remove('dl-canvas-holding');
      document.dispatchEvent(new Event('daylight:workspace-preview-ready'));
      return true;
    }catch(error){console.warn('Warm calendar preview unavailable',error);return false}
  }
  window.daylightCloud = {
    get client() { return client; },
    get user() { return user; },
    get ready() { return !!user && !loading && !conflict; },
    get loading() { return !!loading; },
    save: function () { changesQueued(); },
    /* Apply an account_profiles row as if it arrived over Realtime (tests use this). Returns true when something visible changed. */
    applyAccountProfile: function (row) { var c = applyAccountProfile(row, { force: true }); if (c) { renderSidebar(); writeIdentity(); } return c; },
    retry: function () { if (conflict) { location.reload(); return; } clearTimeout(saveTimer); status('Saving…'); saveWorkspace(); },
    /* True when this sign-in found no saved workspace: a brand-new account (drives first-run onboarding). */
    isNewAccount: function () { return !loadedWithRow; },
    /* Edge functions authenticate with the access token supabase-js attaches. If the session is dead (refresh token
       revoked/used, or the session was signed out elsewhere) every call comes back 401/403 from the function's own
       auth check. So: resolve/refresh the session first, and after a 401/403 stop making background calls for a minute
       instead of hammering the functions with a token that cannot work. */
    ensureSession: async function () {
      if (!client) throw new Error('Sign in to Daylight first');
      if (Date.now() < authBlockedUntil) throw new Error('Your session expired. Sign in again.');
      var result;
      try { result = await client.auth.getSession(); } catch (e) { result = { error: e }; }
      if (result.error || !result.data || !result.data.session) { authBlockedUntil = Date.now() + 60000; throw new Error('Your session expired. Sign in again.'); }
      return result.data.session;
    },
    /* Someone else may have changed this account's calendar (a person it is shared with who can edit). If the server copy is
       newer and nothing here is unsaved, quietly take it. Skipped while any dialog is open or a save is in flight. */
    refreshIfBehind: async function () {
      if (!user || loading || recovery || conflict || saving || !hasRow || document.hidden) return false;
      if (window.settingsState && window.settingsState.transactionActive) return false;
      var overlays = document.getElementById('overlayRoot');
      if (overlays && overlays.children.length) return false;
      try { if (JSON.stringify(workspace()) !== lastSaved) return false; } catch (e) { return false; }
      var who = user.id, seq0 = sessionSequence;
      try {
        var head = await client.from('workspace_snapshots').select('revision').eq('user_id', who).maybeSingle();
        if (head.error || !head.data || Number(head.data.revision) <= revision) return false;
        var full = await client.from('workspace_snapshots').select('payload,revision').eq('user_id', who).maybeSingle();
        if (full.error || !full.data || seq0 !== sessionSequence || !user || user.id !== who) return false;
        if (saving || JSON.stringify(workspace()) !== lastSaved) return false;
        var remoteCals = state.calendars.filter(function (c) { return c.remoteSubscriptionId || c.remoteShareId || c.eventShare; });
        var remoteEvents = state.events.filter(function (e) { return e.feedSubscriptionId || e.feedShareId || e.feedEventShareId; });
        readWorkspace(full.data.payload);
        state.calendars = state.calendars.concat(remoteCals);
        state.events = state.events.concat(remoteEvents);
        revision = Number(full.data.revision) || revision;
        lastSaved = JSON.stringify(workspace());
        cacheWorkspace(who, full.data.payload, revision);
        originalRenderAll(false);
        return true;
      } catch (e) { return false; }
    },
    /* A person pressing "Try again" is not background hammering: let that one attempt through. */
    resetAuthBlock: function () { authBlockedUntil = 0; },
    noteAuthFailure: function (status) { if (status === 401 || status === 403) authBlockedUntil = Date.now() + 60000; },
    /* Save exactly the state at this moment, even while a Settings/calendar
       transaction stays open for further (preview-only) edits. */
    commit: function () {
      if (!user || loading || recovery || conflict) return;
      try { committedSerialized = JSON.stringify(workspace()); } catch (e) { status('Unable to save', true); return; }
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveWorkspace, 0);
      status('Saving…');
    },
    updateProfileMetadata: async function (metadata) {
      var api = window.daylightCloud, activeClient = api.client, activeUser = api.user;
      if (!activeClient || !activeUser) throw new Error('Sign in before updating your profile.');
      /* Name and photo go to the shared profile (Daylight and Shelf); anything else stays in user_metadata. */
      var rest = Object.assign({}, metadata), f = {};
      if ('full_name' in rest) { if (String(rest.full_name || '').trim()) f.name = rest.full_name; delete rest.full_name; }
      if ('avatar_url' in rest) { if (rest.avatar_url) f.avatar = rest.avatar_url; else f.clearAvatar = true; delete rest.avatar_url; }
      if (f.name != null || f.avatar || f.clearAvatar) await saveAccountProfile(f);
      if (!Object.keys(rest).length) return user;
      var result = await activeClient.auth.updateUser({data:rest});
      if (result.error) throw result.error;
      if (user && result.data && result.data.user && result.data.user.id === user.id) user = result.data.user;
      return result.data.user;
    }
  };
  function signature(e) { return JSON.stringify([e.title,e.cal,+e.start,+e.end,e.allDay,e.loc,e.desc,e.repeat,e.rrule,e.exdates]); }
  function ensureMeta(e) {
    if (!e.uid) e.uid = crypto.randomUUID() + '@daylight';
    if (!e.dtstamp) e.dtstamp = new Date().toISOString();
    if (!e.timezone) e.timezone = state.useDeviceTz ? deviceTz() : (state.tzLabel || 'America/New_York');
    if (!Number.isInteger(e.sequence)) e.sequence = 0;
    var sig = signature(e);
    if (e._lastSig && sig !== e._lastSig) { e.sequence++; e.dtstamp = new Date().toISOString(); }
    e._lastSig = sig;
  }
  var originalBuildAuth = buildAuthFormInner;
  var originalRenderAll = renderAll;
  var originalRenderSidebar = renderSidebar;
  var originalPaneGeneral = paneGeneral;

  /* Sign-up and reset are real Supabase calls (daylight-auth.js); there is no fixed demo code. */
  buildAuthFormInner = function () {
    if (authState.mode === 'forgot-code') authState.mode = 'login';   /* sign-up is a real page now (daylight-auth.js) */
    return originalBuildAuth().replace(/<p class="auth-altline">[\s\S]*?<\/p>/, '');
  };
  authCheckCode = function () { /* Reset codes are verified by Supabase, not this UI. */ };
  var switchMode = switchAuthMode;
  switchAuthMode = function () { authState.mode = 'login'; renderAuth(); };
  var authSwitch = document.getElementById('authSwitch');
  if (authSwitch) authSwitch.remove();

  // Cloud saves stay silent. Keep error handling in the persistence path,
  // but never insert a persistent corner status pill.
  function status(message, error) {
    lastStatus = message;
    document.getElementById('cloudStatus')?.remove();
    if (error) lastSyncError = String(message || '');
    else if (/^Saved/.test(String(message))) { lastSyncedAt = Date.now(); lastSyncError = ''; }
    clearTimeout(savingWatch);
    if (!error && /^Saving/.test(String(message))) savingWatch = setTimeout(function () { if (syncState === 'saving') { syncState = 'offline'; lastSyncError = 'Saving is taking longer than expected.'; paintSync(); } }, 30000);
    syncState = error ? 'offline' : (/^Saving/.test(String(message)) ? 'saving' : (/^Saved/.test(String(message)) ? 'saved' : syncState));
    paintSync();
  }

  /* ===== Sync status indicator (header): a dot + short label driven by the REAL save queue and connectivity ===== */
  var syncState = 'saved', syncButtons = [], lastSyncedAt = 0, lastSyncError = '', savingWatch = 0;
  function agoText(t) { if (!t) return 'not yet this session'; var s = Math.round((Date.now() - t) / 1000); if (s < 10) return 'just now'; if (s < 60) return s + ' seconds ago'; var m = Math.round(s / 60); if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago'); return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  (function () {
    var css = document.createElement('style');
    css.textContent = '.dl-sync{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:550;color:var(--muted);white-space:nowrap;transition:background 160ms var(--ease-out),color 160ms var(--ease-out)}' +
      '.dl-sync[hidden]{display:none}.dl-sync:hover{background:var(--hover);color:var(--text)}.dl-sync.is-calm{cursor:pointer}' +
      '.dl-sync-dot{width:8px;height:8px;border-radius:50%;flex:none;background:#22c55e;transition:background 200ms var(--ease-out)}' +
      '.dl-sync.is-saving .dl-sync-dot{background:var(--muted);animation:dlSyncPulse 1s ease-in-out infinite}' +
      '.dl-sync.is-offline{color:#b45309}[data-theme="dark"] .dl-sync.is-offline{color:#f5b04a}.dl-sync.is-offline .dl-sync-dot{background:#f59e0b}' +
      '@keyframes dlSyncPulse{0%,100%{opacity:.4}50%{opacity:1}}body.reduce-motion .dl-sync-dot{animation:none!important}@media (prefers-reduced-motion:reduce){.dl-sync-dot{animation:none!important}}' +
      '@media (max-width:720px){.dl-sync-label{display:none}.dl-sync{padding:0 8px}}' +
      '.dl-sync-pop{position:fixed;z-index:9000;width:260px;padding:14px 16px;border-radius:12px;background:var(--surface);box-shadow:var(--shadow-pop);color:var(--text);font-size:13.5px;line-height:1.45;animation:dl-overlay-show .19s cubic-bezier(.23,1,.32,1) both;transform-origin:100% 0}' +
      '.dl-sync-pop b{display:block;font-size:14px;margin-bottom:2px}.dl-sync-pop p{margin:0 0 12px;color:var(--muted);font-size:12.5px}.dl-sync-pop .btn-primary{height:34px;margin:0;padding:0 16px}';
    document.head.appendChild(css);
  })();
  function syncView() {
    var offlineNet = typeof navigator !== 'undefined' && navigator.onLine === false;
    var st = offlineNet ? 'offline' : syncState;
    return { st: st, label: st === 'saving' ? 'Saving…' : st === 'offline' ? (offlineNet ? 'Offline' : 'Not saved') : 'Saved' };
  }
  function paintSync() {
    var v = syncView();
    syncButtons = syncButtons.filter(function (b) { return b.isConnected; });
    document.querySelectorAll('.dl-sync').forEach(function (b) { if (syncButtons.indexOf(b) === -1) syncButtons.push(b); });
    syncButtons.forEach(function (b) {
      b.hidden = !user;
      b.className = 'dl-sync is-' + v.st + (v.st === 'offline' ? '' : ' is-calm');
      b.querySelector('.dl-sync-label').textContent = v.label;
      b.setAttribute('aria-label', 'Sync status: ' + v.label);
      b.title = v.st === 'offline' ? 'Changes are waiting to be saved' : v.label + ' · last saved ' + agoText(lastSyncedAt);
    });
  }
  function pendingCount() {
    try {
      var cur = workspace(), old = JSON.parse(lastSaved || 'null') || {}, n = 0;
      ['calendars', 'events', 'tasks'].forEach(function (k) {
        var a = cur[k] || [], b = old[k] || [], was = {}, seen = {};
        b.forEach(function (x) { was[String(x.id)] = JSON.stringify(x); });
        a.forEach(function (x) { var id = String(x.id); seen[id] = 1; if (was[id] !== JSON.stringify(x)) n++; });
        b.forEach(function (x) { if (!seen[String(x.id)]) n++; });
      });
      if (JSON.stringify(cur.settings) !== JSON.stringify(old.settings)) n++;
      return Math.max(n, 1);
    } catch (e) { return 1; }
  }
  var syncPop = null;
  function closeSyncPop() { if (syncPop) { var p = syncPop; syncPop = null; if (window.daylightExit) window.daylightExit(p); else p.remove(); document.removeEventListener('mousedown', syncOutside, true); document.removeEventListener('keydown', syncKey, true); } }
  function syncOutside(e) { if (syncPop && !syncPop.contains(e.target) && !(e.target.closest && e.target.closest('.dl-sync'))) closeSyncPop(); }
  function syncKey(e) { if (e.key === 'Escape') closeSyncPop(); }
  function openSyncPop(anchor) {
    if (syncPop) { closeSyncPop(); return; }
    var n = pendingCount(), v = syncView();
    var p = document.createElement('div'); p.className = 'dl-sync-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Sync status');
    var bad = v.st === 'offline';
    p.innerHTML = '<b></b><p data-msg></p><p data-meta></p>' + (bad ? '<button type="button" class="btn-primary" data-retry>' + (conflict ? 'Reload' : 'Retry now') + '</button>' : '');
    p.querySelector('b').textContent = v.st === 'saving' ? 'Saving…' : bad ? (v.label === 'Offline' ? 'You’re offline' : 'Changes aren’t saved yet') : 'All changes saved';
    p.querySelector('[data-msg]').textContent = bad ? (conflict ? 'Your calendar changed on another device. Reload to review it.' : n + (n === 1 ? ' change is' : ' changes are') + ' waiting to be saved. Daylight keeps trying automatically.' + (lastSyncError ? ' (' + lastSyncError + ')' : '')) : v.st === 'saving' ? 'Sending your latest changes.' : 'Your calendar is up to date.';
    p.querySelector('[data-meta]').textContent = 'Saved to your Daylight account · last saved ' + agoText(lastSyncedAt);
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect();
    p.style.top = (r.bottom + 8) + 'px'; p.style.left = Math.max(8, Math.min(window.innerWidth - 268, r.right - 260)) + 'px';
    var rb = p.querySelector('[data-retry]'); if (rb) rb.addEventListener('click', function () { closeSyncPop(); window.daylightCloud.retry(); });
    syncPop = p;
    setTimeout(function () { document.addEventListener('mousedown', syncOutside, true); document.addEventListener('keydown', syncKey, true); }, 0);
  }
  window.daylightSyncIndicator = function () {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'dl-sync is-calm'; b.hidden = !user;
    b.innerHTML = '<span class="dl-sync-dot" aria-hidden="true"></span><span class="dl-sync-label">Saved</span>';
    b.setAttribute('aria-live', 'polite');
    b.addEventListener('click', function () { openSyncPop(b); });
    syncButtons.push(b);
    setTimeout(paintSync, 0);
    return b;
  };
  window.addEventListener('offline', paintSync);
  window.addEventListener('online', function () { paintSync(); });
  document.addEventListener('daylight:workspace-ready', paintSync);
  document.addEventListener('daylight:workspace-signed-out', function () { closeSyncPop(); syncState = 'saved'; paintSync(); });

  /* New accounts get ONLY the built-in US Holidays calendar; their first calendar is created in onboarding. */
  var loadedWithRow = false;
  /* Shelf attachments: a reference to the Shelf file (its id), plus the name/type/size shown in Daylight. No file bytes are copied. */
  function cleanAttachments(list) {
    if (!Array.isArray(list)) return undefined;
    var out = [], seen = Object.create(null);
    list.forEach(function (a) {
      if (!a || typeof a !== 'object' || !/^[0-9a-f-]{36}$/i.test(String(a.id || '')) || seen[a.id]) return;
      seen[a.id] = 1;
      out.push({ id: String(a.id).toLowerCase(), name: String(a.name || 'File').slice(0, 255), mime: String(a.mime || '').slice(0, 120), size: Number(a.size) > 0 ? Number(a.size) : 0, owner: /^[0-9a-f-]{36}$/i.test(String(a.owner || '')) ? String(a.owner).toLowerCase() : '', source: 'shelf' });
    });
    return out.length ? out.slice(0, 20) : undefined;
  }
  function holidaysOnly() { return seedCalendars().filter(function (c) { return c.id === 'holidays'; }); }
  function clearPreviewData() {
    state.events = [];
    state.tasks = [];
    state.calendars = seedCalendars();
    state.feeds = [];
    state.profileName = 'Account';
    state.firstName = 'Account';
    state.avatarUrl = '';
    state.birthday = ''; state.birthdaySeed = '';
    state.shareColors = {};
    state.customColors = [];
    state.view = 'month';
    state.section = 'calendar';
    state.cursor = new Date(BOOT_TODAY);
    state.selected = new Date(BOOT_TODAY);
    state.defaultCalendarId = null;
    state.themeMode = 'system';
    state.reduceMotion = false;
    state.remind15 = true;
    state.dailySummary = false;
    state.sidebarRail = false;
    applySettingsSnapshot(SETTINGS_DEFAULTS);
  }
  clearPreviewData();

  /* An address counts as this account's photo only if it sits inside the account's own storage folder. */
  function ownsAvatar(url) {
    return typeof url === 'string' && !!url && !!user && url.indexOf('/' + user.id + '/') !== -1;
  }
  /* Does a stored name plausibly belong to this email address? ("Alex Rivera" fits alexrivera@...; it does not fit user@...) */
  function nameFitsEmail(name, email) {
    var norm = function (t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var n = norm(name), local = norm(String(email || '').split('@')[0]);
    if (n.length < 3 || local.length < 3) return false;
    return local.indexOf(n) !== -1 || n.indexOf(local) !== -1;
  }
  function accountName(account) {
    var metadata = account.user_metadata || {};
    return String(metadata.full_name || metadata.name || (account.email || '').split('@')[0] || 'Account').trim() || 'Account';
  }

  function dateValue(value) {
    var d = new Date(value);
    return !isNaN(d.getTime()) ? d : null;
  }
  /* Convert legacy RFC all-day UTC-midnight values to local calendar days. */
  function workspaceEventDate(value, allDay, isEnd) {
    var d = dateValue(value);
    if (!d || !allDay) return d;
    if (d.getUTCHours() || d.getUTCMinutes() || d.getUTCSeconds() || d.getUTCMilliseconds()) return d;
    var local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (isEnd) local.setMinutes(local.getMinutes() - 1);
    return local;
  }

  function normalizeCalendarList(raw, holidayIds) {
    /* New/legacy accounts without a saved calendar list need all defaults,
       not just the built-in holiday calendar. */
    if (!Array.isArray(raw) || !raw.length) return holidaysOnly();
    var output = [], seen = Object.create(null);
    (Array.isArray(raw) ? raw : []).forEach(function (item) {
      if (!item || typeof item !== 'object' || item.id == null) return;
      var id = String(item.id), name = String(item.name || 'Calendar');
      var isHoliday = id === 'holidays' ||
        ((item.builtin || item.subscribed) && name.trim().toLowerCase() === 'us holidays');
      if (isHoliday) {
        holidayIds[id] = true;
        id = 'holidays';
        name = 'US Holidays';
      }
      if (seen[id]) return;
      seen[id] = true;
      output.push({
        id: id, name: name, color: (PALETTE[item.color] || (typeof item.color === 'string' && /^#[0-9a-f]{6}$/i.test(item.color))) ? item.color : 'blue',
        hidden: !!item.hidden, subscribed: isHoliday || !!item.subscribed,
        shared: !isHoliday && !!item.shared, builtin: !!isHoliday,
        publicLink: !isHoliday && typeof item.publicLink === 'string' && /^https:\/\//.test(item.publicLink) ? item.publicLink : '',
        defaultReminder: !isHoliday && item.defaultReminder != null && Number.isFinite(Number(item.defaultReminder)) ? Number(item.defaultReminder) : null
      });
    });
    if (!seen.holidays) {
      var builtIn = seedCalendars().filter(function (c) { return c.id === 'holidays'; })[0];
      if (builtIn) output.push(builtIn);
    }
    return output.length ? output : holidaysOnly();
  }

  function readWorkspace(payload) {
    if (!payload || typeof payload !== 'object') return;
    var holidayIds = Object.create(null);
    holidayIds.holidays = true;
    state.calendars = normalizeCalendarList(payload.calendars, holidayIds);
    if (Array.isArray(payload.events)) {
      state.events = payload.events.map(function (e) {
        var allDay = !!e.allDay;
        var start = workspaceEventDate(e.start != null ? e.start : e.startMs, allDay, false);
        var end = workspaceEventDate(e.end != null ? e.end : e.endMs, allDay, true);
        if (!start || !end) return null;
        var id = Number(e.id);
        if (!Number.isSafeInteger(id) || id <= 0) id = ++uid;
        uid = Math.max(uid, id);
        return {
          id: id, title: String(e.title || 'Untitled'), cal: String(e.cal || 'personal'),
          start: start, end: end, allDay: allDay, loc: String(e.loc || ''),
          desc: String(e.desc || ''), repeat: e.repeat || null, repeatEnd:e.repeatEnd||null, accent:e.accent||null, weekdaysOnly:!!e.weekdaysOnly, birthday:!!e.birthday, banner: (typeof e.banner === 'string' && /^(none|dl-banner-[a-z0-9-]+)$/.test(e.banner)) ? e.banner : undefined,
          reminder: e.reminder == null ? null : Number(e.reminder),
          declined: !!e.declined, uid: e.uid, rrule: e.rrule,
          exdates: e.exdates, feedKey: e.feedKey,
          timezone: e.timezone, dtstamp:e.dtstamp, sequence:e.sequence,
          recurrenceId:e.recurrenceId, status:e.status,
          placeId:e.placeId||null,locationLat:e.locationLat??null,locationLng:e.locationLng??null,
          attachments: cleanAttachments(e.attachments)
        };
      }).filter(function (ev) {
        /* Old snapshots duplicated built-in holidays as stored event rows.
           Holiday dates now come only from usHolidaysForYear in the app. */
        return ev && !holidayIds[ev.cal];
      });
    }
    if (Array.isArray(payload.tasks)) {
      state.tasks = payload.tasks.map(function (t) {
        /* A task may legitimately have no due date (null) — only a
           present-but-unparseable date drops the task. */
        var rawDue = t.due != null ? t.due : t.dueMs;
        var due = rawDue == null ? null : dateValue(rawDue);
        if (rawDue != null && !due) return null;
        var id = Number(t.id);
        if (!Number.isSafeInteger(id) || id <= 0) id = ++uid;
        uid = Math.max(uid, id);
        return {
          id: id, title: String(t.title || 'Untitled task'), desc: String(t.desc || t.description || ''),
          cal: String(t.cal || 'personal'), due: due,
          hasTime: !!t.hasTime, done: !!(t.done || t.completed)
        };
      }).filter(Boolean);
    }
    state.events.forEach(ensureMeta);
    state.feeds = Array.isArray(payload.feeds)
      ? payload.feeds.filter(function (f) { return f && typeof f.url === 'string'; })
      : [];
    var settings = payload.settings || {};
    applySettingsSnapshot(settings);
    if (typeof settings.themeMode === 'string' && ['dark','light','system'].indexOf(settings.themeMode) !== -1) state.themeMode = settings.themeMode;
    /* Accent and when the look last changed: shared with Shelf (daylight-look.js picks the newer of this and the device's cookie). */
    state.accent = typeof settings.accent === 'string' && /^#[0-9A-Fa-f]{6}$/.test(settings.accent) ? settings.accent.toUpperCase() : '';
    state.lookAt = typeof settings.lookAt === 'number' ? settings.lookAt : 0;
    /* Identity (name, photo) belongs to the SIGNED-IN account's own record, never to whatever a stored workspace
       happens to carry. The account's record (auth metadata, then its email) is the base; a name saved in the workspace
       is honored only when it is stamped as this account's own, or (older workspaces without a stamp) only when it
       plausibly belongs to this account's email and the account's record has no name. A photo is honored only when its
       address is inside this account's own folder. Anything else is ignored. */
    var metadata = (user && user.user_metadata) || {};
    var savedFullName = typeof settings.profileName === 'string' ? settings.profileName.trim() : '';
    if (savedFullName && user) {
      var stamped = settings.identityOwner === user.id;
      var metaHasName = !!String(metadata.full_name || metadata.name || '').trim();
      if (!(stamped || (!settings.identityOwner && !metaHasName && nameFitsEmail(savedFullName, user.email)))) savedFullName = '';
    } else savedFullName = '';
    if (savedFullName) state.profileName = savedFullName;
    /* Keep the first-name and full-name fields in sync (never show a stale
       hard-coded profile name or the email username when a name exists). */
    state.firstName = state.profileName.split(/\s+/)[0] || 'Account';
    if (typeof settings.sidebarRail === 'boolean') state.sidebarRail = settings.sidebarRail;
    if (typeof settings.reduceMotion === 'boolean') state.reduceMotion = settings.reduceMotion;
    if (typeof settings.remind15 === 'boolean') state.remind15 = settings.remind15;
    if (typeof settings.dailySummary === 'boolean') state.dailySummary = settings.dailySummary;
    state.avatarUrl = [metadata.avatar_url, settings.avatarUrl].filter(function (u) { return ownsAvatar(u); })[0] || '';
    /* The shared account profile (Daylight and Shelf) wins over the copy stored in the workspace. */
    if (acct && user && acct.id === user.id) {
      if (acct.full_name) { state.profileName = acct.full_name; state.firstName = acct.full_name.split(/\s+/)[0] || 'Account'; }
      state.avatarUrl = ownsAvatar(acct.avatar_url) ? acct.avatar_url : '';
    }
    state.shareColors = settings.shareColors && typeof settings.shareColors === 'object' && !Array.isArray(settings.shareColors) ? settings.shareColors : {};
    state.birthday = typeof settings.birthday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(settings.birthday) ? settings.birthday : '';
    state.birthdaySeed = typeof settings.birthdaySeed === 'string' ? settings.birthdaySeed : '';
    if (window.daylightSyncBirthday) { try { window.daylightSyncBirthday(); } catch (e) { /* a birthday top-up must never block loading */ } }
    state.customColors = Array.isArray(settings.customColors)
      ? settings.customColors.filter(function (color) { return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color); }).slice(0,30)
      : [];
    document.body.classList.toggle('reduce-motion', !!state.reduceMotion);
    state.defaultView = 'month';
    if (typeof settings.defaultView === 'string' && ['day','week','month','agenda'].indexOf(settings.defaultView) !== -1) { state.view = settings.defaultView; state.defaultView = settings.defaultView; }
    /* Navigation state is NOT restored (Part 1 + 11.11): a fresh
       load always lands on today in the default view, with today as
       the selection. A persisted selected date survived reloads and
       masqueraded as a second "today", and new events defaulted to
       that stale date. payload.ui is ignored entirely now. */
  }

  function workspace() {
    return {
      version: 2,
      /* Subscribed and shared-with-me calendars (and their events) are never part of this account's own workspace. */
      calendars: state.calendars.filter(function (c) { return !c.remoteSubscriptionId && !c.remoteShareId && !c.eventShare; }).map(function (c) {
        var out = { id:c.id, name:c.name, color:c.color, hidden:!!c.hidden,
          subscribed:!!c.subscribed, shared:!!c.shared, builtin:!!c.builtin };
        if (c.publicLink) out.publicLink = String(c.publicLink);
        if (c.defaultReminder != null && Number.isFinite(Number(c.defaultReminder))) out.defaultReminder = Number(c.defaultReminder);
        return out;
      }),
      events: state.events.filter(function (e) { return !e.feedSubscriptionId && !e.feedShareId && !e.feedEventShareId && String(e.cal).indexOf('share:') !== 0 && String(e.cal).indexOf('evs:') !== 0; }).map(function (e) {
        ensureMeta(e);
        return { id:e.id, title:e.title, cal:e.cal, start:e.start.toISOString(),
          end:e.end.toISOString(), allDay:!!e.allDay, loc:e.loc || '',
          desc:e.desc || '', repeat:e.repeat || null, repeatEnd:e.repeatEnd || null, accent:e.accent || null, weekdaysOnly:!!e.weekdaysOnly, birthday:!!e.birthday, banner:e.banner||undefined, reminder:e.reminder == null ? null : e.reminder,
          declined:!!e.declined, uid:e.uid, rrule:e.rrule, exdates:e.exdates, feedKey:e.feedKey,
          timezone:e.timezone,dtstamp:e.dtstamp,sequence:e.sequence,
          recurrenceId:e.recurrenceId,status:e.status,
          placeId:e.placeId||null,locationLat:e.locationLat??null,locationLng:e.locationLng??null,
          attachments: cleanAttachments(e.attachments) };
      }),
      tasks: state.tasks.map(function (t) {
        return { id:t.id, title:t.title, desc:t.desc || '', cal:t.cal, due:t.due ? t.due.toISOString() : null,
          hasTime:!!t.hasTime, done:!!t.done };
      }),
      feeds: state.feeds.map(function (f) { return {url:f.url,name:f.name}; }),
      settings: Object.assign({}, settingsSnapshot(), {
        themeMode:state.themeMode, accent:state.accent || '', lookAt:state.lookAt || 0, firstName:state.firstName,
        profileName:state.profileName, sidebarRail:state.sidebarRail,
        reduceMotion:state.reduceMotion, remind15:state.remind15,
        dailySummary:state.dailySummary, avatarUrl:state.avatarUrl || '', birthday:state.birthday || '', birthdaySeed:state.birthdaySeed || '', shareColors:state.shareColors || {}, identityOwner:user ? user.id : null,
        customColors:Array.isArray(state.customColors)?state.customColors.slice(0,30):[]
      }),
      /* No navigation state is persisted (see the restore note):
         cursor/selected/view/section always start fresh on load. */
      ui: {}
    };
  }

  function changesQueued() {
    if (!user || loading || recovery || conflict) return;
    if (window.settingsState && window.settingsState.transactionActive) return;
    try {
      if (JSON.stringify(workspace()) === lastSaved) return;
    } catch (e) { status('Unable to save', true); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveWorkspace, 320);
    status('Saving…');
  }

  async function saveWorkspace() {
    clearTimeout(saveTimer);
    if (!user || loading || recovery || conflict) return;
    if (saving) { saveAgain = true; return; }
    var serialized;
    var inTransaction = !!(window.settingsState && window.settingsState.transactionActive);
    if (inTransaction && !committedSerialized) return; // previews are never saved
    try { serialized = inTransaction ? committedSerialized : JSON.stringify(workspace()); }
    catch (e) { status('Unable to serialize changes', true); return; }
    if (serialized === lastSaved) { status('Saved'); return; }
    saving = true;
    var saveUser = user.id;
    try {
      var result;
      if (hasRow) {
        result = await client.from('workspace_snapshots')
          .update({payload: JSON.parse(serialized), revision:revision + 1})
          .eq('user_id', saveUser).eq('revision', revision).select('revision').maybeSingle();
        if (result.error) throw result.error;
        if (!result.data || !Number.isFinite(Number(result.data.revision))) {
          var latest = await client.from('workspace_snapshots')
            .select('payload,revision').eq('user_id', saveUser).maybeSingle();
          if (latest.error) throw latest.error;
          if (latest.data && JSON.stringify(latest.data.payload) === serialized) {
            revision = Number(latest.data.revision) || revision;
          } else {
            conflict = true;
            status('Sync conflict — reload to review', true);
            toast('Your calendar changed on another device. Reload to review before saving.', {
              label:'Reload', fn:function () { location.reload(); }
            });
            return;
          }
        } else revision = Number(result.data.revision);
      } else {
        result = await client.from('workspace_snapshots')
          .insert({user_id:saveUser, payload:JSON.parse(serialized), revision:1})
          .select('revision').single();
        if (result.error) throw result.error;
        revision = result.data.revision;
        hasRow = true;
      }
      if (!user || user.id !== saveUser) return;
      lastSaved = serialized;
      if (committedSerialized === serialized) committedSerialized = null;
      cacheWorkspace(saveUser,JSON.parse(serialized),revision);
      status('Saved to cloud');
    } catch (error) {
      console.error('Daylight save failed', error);
      status('Save failed — retrying', true);
      toast('Could not save Daylight data: ' + (error.message || 'Connection failed'));
      saveAgain = true;
    } finally {
      saving = false;
      if (saveAgain && !conflict && user && user.id === saveUser && !loading) {
        saveAgain = false;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveWorkspace, 2500);
      } else if (user && user.id === saveUser && !loading) {
        changesQueued();
      }
    }
  }

  /* ---- One profile for Daylight and Shelf ---------------------------------------------------------------------
     Name, photo and email live in public.account_profiles on main (one row per account). Daylight reads it when the
     workspace loads, saves through account_profile_save(), and listens to it over Realtime, so a change made in
     Shelf shows here at once. It wins over the name/photo copy kept in the workspace settings. If the
     table isn't there (an older database), user_metadata is used as before. */
  var acct = null, acctChannel = null, acctRetry = 0;
  function fetchAccountProfile(id) {
    try {
      return Promise.resolve(client.from('account_profiles').select('id,email,full_name,avatar_url').eq('id', id).maybeSingle())
        .then(function (r) { return r && !r.error ? r.data : null; }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  /* Put the profile into the page. Returns true when something visible changed. */
  function applyAccountProfile(row, opts) {
    if (!row || !user || row.id !== user.id) return false;
    acct = row;
    var before = JSON.stringify([state.profileName, state.avatarUrl, user.email]);
    if (row.email && row.email !== user.email) { user.email = row.email; window.__dlIdentityEmail = row.email; }
    user.user_metadata = Object.assign({}, user.user_metadata || {}, { full_name: row.full_name || '', name: row.full_name || '', avatar_url: row.avatar_url || null });
    /* Mid-edit in Settings: the open transaction keeps its own name/photo; this is applied once it closes. */
    if (window.settingsState && window.settingsState.transactionActive && !(opts && opts.force)) {
      clearTimeout(acctRetry); acctRetry = setTimeout(function () { if (acct) live(acct); }, 1500);
    } else {
      if (row.full_name) { state.profileName = row.full_name; state.firstName = row.full_name.split(/\s+/)[0] || 'Account'; }
      state.avatarUrl = ownsAvatar(row.avatar_url) ? row.avatar_url : '';
    }
    return JSON.stringify([state.profileName, state.avatarUrl, user.email]) !== before;
  }
  function live(row) {
    if (loading) { acct = row; return; }
    if (applyAccountProfile(row)) { renderSidebar(); writeIdentity(); if (window.settingsState && window.settingsState.redrawPane && !window.settingsState.transactionActive) { try { window.settingsState.redrawPane(); } catch (e) {} } }
  }
  function watchAccountProfile(id) {
    unwatchAccountProfile();
    try {
      acctChannel = client.channel('account-profile-' + id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'account_profiles', filter: 'id=eq.' + id }, function (m) { if (m && m.new) live(m.new); })
        .subscribe(function (st) { if (st === 'SUBSCRIBED') fetchAccountProfile(id).then(function (r) { if (r) live(r); }); });
    } catch (e) { acctChannel = null; }
  }
  function unwatchAccountProfile() {
    clearTimeout(acctRetry);
    if (acctChannel) { try { client.removeChannel(acctChannel); } catch (e) {} acctChannel = null; }
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && user && !loading) fetchAccountProfile(user.id).then(function (r) { if (r) live(r); });
  });
  /* Save the name and/or photo for all three apps. f = { name } | { avatar } | { clearAvatar: true } */
  async function saveAccountProfile(f) {
    var r = await client.rpc('account_profile_save', { p_full_name: f.name != null ? f.name : null, p_avatar_url: f.avatar || null, p_clear_avatar: !!f.clearAvatar });
    if (!r.error) { if (r.data) applyAccountProfile(r.data, { force: true }); return; }
    if (!(r.error.code === 'PGRST202' || /account_profile_save/.test(r.error.message || ''))) throw r.error;
    var data = {}; if (f.name != null) data.full_name = f.name; if (f.avatar) data.avatar_url = f.avatar; if (f.clearAvatar) data.avatar_url = null;
    var u = await client.auth.updateUser({ data: data });
    if (u.error) throw u.error;
    if (user && u.data && u.data.user && u.data.user.id === user.id) user = u.data.user;
  }

  async function loadForUser(account, retry) {
    if (!account || recovery) return;
    if (user && user.id === account.id && !retry) return;
    if (user && user.id !== account.id) { forgetCaches(user.id); clearPreviewData(); teardownSessionUi(); }
    var seq = ++sessionSequence;
    loading = true;
    conflict = false;
    clearTimeout(saveTimer);
    user = account;
    status('Loading calendar…');
    const authRoot=document.getElementById('authRoot');
    if(authRoot)authRoot.innerHTML='';
    const appRoot=document.getElementById('app');
    if(appRoot)appRoot.hidden=false;
    /* Cache first: with a snapshot the calendar is already on screen (page
       shell + early cache render) and there is no artificial hold. Only a
       true cold load shows the spinner. */
    var fromCache = (warmShown && warmShown.id === account.id) || warmWorkspace(account,seq);
    if (!fromCache) {
      document.dispatchEvent(new Event('daylight:workspace-loading'));
      originalRenderAll(false);
    }
    var profileP = fetchAccountProfile(account.id);
    try {
      var response = await client.from('workspace_snapshots')
        .select('payload,revision').eq('user_id', account.id).maybeSingle();
      if (response.error) throw response.error;
      if (seq !== sessionSequence) return;
      clearTimeout(workspaceRetryTimer);
      clearPreviewData();
      state.profileName = accountName(account);
      state.firstName = state.profileName.split(/\s+/)[0];
      hasRow = !!response.data;
      revision = response.data ? Number(response.data.revision) || 0 : 0;
      loadedWithRow = hasRow;
      if (hasRow) readWorkspace(response.data.payload);
      else { state.calendars = seedCalendars().filter(function (c) { return c.id !== 'life'; }); state.defaultCalendarId = null; state.events = []; state.tasks = []; }
      var profileRow = await profileP;
      if (seq !== sessionSequence) return;
      if (profileRow) applyAccountProfile(profileRow, { force: true });
      watchAccountProfile(account.id);
      lastSaved = JSON.stringify(workspace());
      if(hasRow)cacheWorkspace(account.id,response.data.payload,revision);
      loading = false;
      applyTheme();
      document.getElementById('authRoot').innerHTML = '';
      document.getElementById('app').hidden = false;
      if (window.daylightTurnstile) setTimeout(window.daylightTurnstile.maybeRandom, 4000);
      /* Refresh behind the cache: identical data repaints nothing; changed data
         re-renders inside the same layout. */
      var unchanged = fromCache && warmShown && warmShown.id === account.id && hasRow &&
        warmShown.payload === JSON.stringify(response.data.payload) &&
        warmShown.name === state.profileName && warmShown.avatar === state.avatarUrl;
      if (account.email) window.__dlIdentityEmail = account.email;
      if (!unchanged) originalRenderAll(false);
      warmShown = null;
      writeIdentity();
      document.dispatchEvent(new Event('daylight:workspace-ready'));
      document.body.classList.remove('booting');
      status('Saved to cloud');
      authState.password = '';
      authState.newPassword = '';
      authState.confirmPassword = '';
    } catch (error) {
      if (seq !== sessionSequence) return;
      console.error('Daylight load failed', error);
      loading = true;
      status('Unable to load — retrying…', true);
      clearTimeout(workspaceRetryTimer);
      workspaceRetryTimer = setTimeout(function () { loadForUser(account, true); }, 2000);
    }
  }

  function forgetCaches(id) {
    try {
      if (id) { localStorage.removeItem(cacheKey(id)); localStorage.removeItem('daylight-first-paint:' + id); localStorage.removeItem('daylight-identity:' + id); localStorage.removeItem('daylight-subscription-cache:' + id); }
      /* Any other per-account cache an earlier build left behind (keys are 'daylight-<name>:<account id>'). */
      if (id) { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('daylight-') === 0 && k.slice(-(id.length + 1)) === ':' + id) localStorage.removeItem(k); }); }
    } catch (e) {}
  }
  /* Everything on the page that can name an account or belong to its session: open dialogs (Settings included),
     menus, popovers, the drawer, the sidebar/header/view markup and the identity globals. Run on every sign-out and
     whenever a different account takes over, so nothing of the previous account can show, even for one frame. */
  function teardownSessionUi() {
    ['closeMenu', 'closePopover', 'closeDrawer', 'closeNotifPanel', 'closeSearch'].forEach(function (name) {
      try { if (typeof window[name] === 'function') window[name](); else if (typeof eval('typeof ' + name) === 'string' && eval('typeof ' + name) === 'function') eval(name + '()'); } catch (e) {}
    });
    var overlays = document.getElementById('overlayRoot');
    if (overlays) overlays.innerHTML = '';
    document.querySelectorAll('.menu, .popover, .dl-notif-panel, .palette-backdrop, #dlSettingsDiscardConfirm').forEach(function (n) { n.remove(); });
    try { if (window.settingsState) { settingsState.transactionActive = false; settingsState.markDirty = null; settingsState.redrawPane = null; } } catch (e) {}
    ['sidebar', 'headerBand', 'viewWrap'].forEach(function (id) { var n = document.getElementById(id); if (n) n.innerHTML = ''; });
    unwatchAccountProfile(); acct = null;
    window.__dlIdentityEmail = '';
    window.__dlFromCache = false;
    try { authState.email = ''; authState.password = ''; authState.newPassword = ''; authState.confirmPassword = ''; } catch (e) {}
    try { state.section = 'calendar'; } catch (e) {}
  }
  function showSignedOut() {
    if (user) forgetCaches(user.id);
    else if (warmShown) forgetCaches(warmShown.id);
    warmShown = null;
    sessionSequence++;
    clearTimeout(workspaceRetryTimer);
    user = null; hasRow = false; revision = 0; lastSaved = '';
    loading = true; saving = false; saveAgain = false; conflict = false;
    clearTimeout(saveTimer);
    clearPreviewData();
    teardownSessionUi();
    document.dispatchEvent(new Event('daylight:workspace-signed-out'));
    document.getElementById('app').hidden = true;
    authState.mode = window.daylightRoute ? window.daylightRoute.authMode() : 'login';
    authState.password = '';
    authState.newPassword = '';
    authState.confirmPassword = '';
    authState.justReset = false;
    /* signed out on the app page: the sign-in screen is its own page now */
    if (window.daylightRoute && window.daylightRoute.goLogin()) return;
    var root = document.getElementById('authRoot');
    root.innerHTML = '';
    renderAuth();
    document.body.classList.remove('booting');
    document.getElementById('cloudStatus')?.setAttribute('hidden', '');
  }

  enterApp = async function () {
    if (!client) { toast('Authentication is unavailable. Check your network and reload.'); return; }
    var root = document.getElementById('authRoot');
    var button = root.querySelector('.auth-primary');
    /* Read what is actually in the form at the moment of submitting. The typed-value copy in authState is only updated by input events, which a
       browser's autofill or a pasted value may never fire, so it could still hold an earlier account's address. */
    captureAuthInputs(root);
    var email = (authState.email || '').trim();
    var password = authState.password || '';
    if (!validEmail(email) || !password) return;
    if (button) { button.disabled = true; button.textContent = 'Signing in…'; }
    signingInEmail = email.toLowerCase();
    try {
      if (window.daylightTurnstile) await window.daylightTurnstile.check('login');
      /* A session cached in this browser belongs to someone else the moment different credentials are submitted: drop it (this browser only,
         other devices and connected assistants keep theirs) so it can never be what the next page loads. */
      try {
        var cached = await client.auth.getSession();
        var cu = cached && cached.data && cached.data.session && cached.data.session.user;
        if (cu && String(cu.email || '').toLowerCase() !== signingInEmail) { forgetCaches(cu.id); await client.auth.signOut({ scope: 'local' }); }
      } catch (e0) {}
      var result = await client.auth.signInWithPassword({email:email,password:password});
      if (result.error) throw result.error;
      if (!result.data || !result.data.user) throw new Error('No authenticated user was returned');
      /* the account that signed in must be the one whose address was submitted */
      if (String(result.data.user.email || '').toLowerCase() !== signingInEmail) {
        try { await client.auth.signOut({ scope: 'local' }); } catch (e1) {}
        throw new Error('Sign-in did not match the address you entered. Please try again.');
      }
      if (window.daylightRoute && window.daylightRoute.goDashboard()) return;
      await loadForUser(result.data.user);
    } catch (error) {
      console.error('Daylight sign-in failed', error);
      var pw = root.querySelector('#authPassword');
      var shown = error.message || 'Sign-in failed';
      if (pw) authSetErr(root, pw, true, shown);
      toast(shown);
    } finally {
      signingInEmail = '';
      if (button && document.contains(button)) { button.disabled = false; button.textContent = 'Log in'; }
    }
  };

  logOut = async function () {
    if (!client) { showSignedOut(); return; }
    try {
      if (user && !loading) await saveWorkspace();
      var result = await client.auth.signOut({ scope: "local" }); /* local: a global sign-out would also end every connected assistant (MCP) session */
      if (result.error) throw result.error;
      showSignedOut();
    } catch (error) {
      toast('Could not sign out: ' + (error.message || 'Try again'));
    }
  };

  async function sendResetEmail() {
    if (!client) { toast('Authentication is unavailable'); return; }
    var root = document.getElementById('authRoot');
    captureAuthInputs(root);
    var email = (authState.email || '').trim();
    if (!validEmail(email)) {
      var emailInput = root.querySelector('#authEmail');
      if (emailInput) { authSetErr(root, emailInput, true, 'Enter your email first'); emailInput.focus(); }
      return;
    }
    var result = await client.auth.resetPasswordForEmail(email, {
      redirectTo: (window.daylightRoute ? window.daylightRoute.authReturn : location.origin + location.pathname)
    });
    if (result.error) toast('Reset email failed: ' + result.error.message);
    else toast('If the account exists, check its inbox for the password-reset link.');
  }

  async function updatePassword() {
    if (!client || !recovery) return;
    var root = document.getElementById('authRoot');
    var inputs = [root.querySelector('#authNewPassword'),root.querySelector('#authConfirmPassword')];
    if (!inputs.every(function (input) { return input && authShowErrFor(root,input,true); })) return;
    var submit = root.querySelector('.auth-primary');
    if (submit) { submit.disabled = true; submit.textContent = 'Updating…'; }
    var result = await client.auth.updateUser({password:inputs[0].value});
    if (result.error) {
      toast('Password reset failed: ' + result.error.message);
      if (submit) { submit.disabled = false; submit.textContent = 'Reset password'; }
      return;
    }
    recovery = false;
    history.replaceState(null,'',location.pathname);
    await client.auth.signOut({ scope: "local" });
    showSignedOut();
    authState.justReset = true;
    renderAuth();
    toast('Password updated. You can now sign in.');
  }

  document.addEventListener('click', function (event) {
    var forgot = event.target.closest && event.target.closest('#authForgot');
    if (forgot) {
      event.preventDefault();
      event.stopImmediatePropagation();
      sendResetEmail();
      return;
    }
    if (!user || loading) return;
    setTimeout(changesQueued, 0);
  }, true);
  document.addEventListener('submit', function (event) {
    if (event.target && event.target.id === 'authForm' && authState.mode === 'forgot-new') {
      event.preventDefault();
      event.stopImmediatePropagation();
      updatePassword();
    }
  }, true);
  document.addEventListener('change', function () { setTimeout(changesQueued,0); }, true);
  document.addEventListener('input', function () {
    if (!user || loading) return;
    setTimeout(changesQueued,0);
  }, true);
  document.addEventListener('keydown', function (event) {
    if (!user || loading) return;
    if (event.key === 'Enter' || event.key === 'Escape') setTimeout(changesQueued,25);
  }, true);

  renderAll = function () {
    originalRenderAll.apply(this, arguments);
    changesQueued();
  };
  renderSidebar = function () {
    originalRenderSidebar.apply(this, arguments);
    var emailNode = document.querySelector('.profile-email');
    /* Until the session resolves, keep the cached email (never blank it). */
    if (emailNode) emailNode.textContent = (user && user.email) || window.__dlIdentityEmail || '';
  };
  paneGeneral = function (pane, close) {
    originalPaneGeneral(pane, close);
    var emailInput = pane.querySelector('input[disabled]');
    if (emailInput && emailInput.type !== 'checkbox') emailInput.value = user && user.email || '';

    /* The preview edited "first name" on every keystroke and reconstructed
       the full name repeatedly, causing a visibly unstable profile. Replace
       only that field's old event listener with a commit-on-blur editor. */
    var oldInput = pane.querySelector('#gsName');
    if (!oldInput) return;
    var nameLabel = pane.querySelector('label[for="gsName"]');
    if (nameLabel) nameLabel.textContent = 'Full name';
    var nameField = oldInput.closest('.field');
    var hint = nameField && nameField.querySelector('.inline-note');
    if (hint) hint.textContent = 'Your name on this account. Changes save when you finish editing.';
    var nameInput = oldInput.cloneNode(true);
    oldInput.replaceWith(nameInput); /* Removes the old per-keystroke handler. */
    nameInput.value = state.profileName || '';
    nameInput.autocomplete = 'name';
    nameInput.placeholder = 'Your name';
    var commitName = function () {
      var newName = nameInput.value.replace(/\s+/g, ' ').trim();
      if (!newName) {
        nameInput.value = state.profileName;
        return;
      }
      nameInput.value = newName;
      if (newName === state.profileName) return;
      state.profileName = newName;
      state.firstName = newName.split(' ')[0];
      renderSidebar(); /* Sidebar only: never replace the focused editor. */
      changesQueued();
      if (settingsState && settingsState.markDirty) settingsState.markDirty();
    };
    nameInput.addEventListener('change', commitName);
    nameInput.addEventListener('blur', commitName);
    nameInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); nameInput.blur(); }
      if (event.key === 'Escape') { nameInput.value = state.profileName; nameInput.blur(); }
    });
  };

  /* Profile metadata is saved only after Settings confirms the transaction. */
  document.addEventListener('daylight:settings-committed', function (e) {
    var nextName = e.detail && e.detail.name;
    var previousName = e.detail && e.detail.previousName;
    var nextAvatar = e.detail && e.detail.avatarUrl;
    var previousAvatar = e.detail && e.detail.previousAvatarUrl;
    var updates = {};
    if (nextName && nextName !== previousName) updates.full_name = nextName;
    if (nextAvatar !== undefined && nextAvatar !== previousAvatar) updates.avatar_url = nextAvatar || null;
    if (!client || !user || !Object.keys(updates).length) return;
    var f = {};
    if (updates.full_name) f.name = updates.full_name;
    if ('avatar_url' in updates) { if (updates.avatar_url) f.avatar = updates.avatar_url; else f.clearAvatar = true; }
    /* The shared profile: Shelf shows the change at once. */
    saveAccountProfile(f).then(function () { renderSidebar(); writeIdentity(); }).catch(function (error) {
      console.warn('Profile update failed:', error && error.message || error);
      if (typeof toast === 'function') toast('Couldn’t save your profile. Try again.');
    });
  });

  /* Cloud accounts must never lose data through a legacy demo reset action. */
  resetDemoData = function () {
    toast('Demo reset is unavailable for cloud accounts. Your data is safe.');
  };

  /* ---- First-paint snapshot (see the shell in index.html) -------------
     After a normal load, once the calendar is in its home state (calendar
     section, default view, this month, nothing open), the rendered sidebar,
     header and view are stored for this account. The next load paints them
     straight from the HTML, before any script runs. Keyed by account; used
     only for the same build, the same day, the same theme and a similar
     window size; removed on sign-out. */
  function homeState() {
    try {
      var today = new Date();
      return state.section === 'calendar' && state.view === (state.defaultView || 'month') &&
        state.cursor && state.cursor.getFullYear() === today.getFullYear() && state.cursor.getMonth() === today.getMonth() &&
        !document.querySelector('#overlayRoot > *') && !document.querySelector('.popover,.menu,.dl-notif-panel') &&
        !document.body.classList.contains('dl-canvas-holding') && !document.getElementById('dlWorkspaceLoading') &&
        !(window.settingsState && window.settingsState.transactionActive);
    } catch (e) { return false; }
  }
  function saveFirstPaint() {
    if (user && !loading) writeIdentity();
    if (!user || loading || conflict || !homeState()) return;
    try {
      var d = new Date();
      var snap = {
        b: window.__DL_BUILD || 'dev', d: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(),
        t: document.documentElement.getAttribute('data-theme'), w: innerWidth, h: innerHeight,
        s: document.getElementById('sidebar').innerHTML, hd: document.getElementById('headerBand').innerHTML.replace(/<span class="dl-notif-badge"[^>]*>[^<]*<\/span>/g, ''),
        v: document.getElementById('viewWrap').innerHTML,
        rail: document.getElementById('sidebar').classList.contains('rail'),
        bc: document.body.className.split(/\s+/).filter(function (c) { return c && c !== 'booting' && c !== 'dl-canvas-holding'; }).join(' ')
      };
      var text = JSON.stringify(snap);
      if (text.length < 1500000) localStorage.setItem('daylight-first-paint:' + user.id, text);
    } catch (e) { /* storage full or unavailable: the next load simply has no snapshot */ }
  }
  var snapshotTimer = null;
  function scheduleSnapshot(delay) { clearTimeout(snapshotTimer); snapshotTimer = setTimeout(saveFirstPaint, delay || 1800); }
  document.addEventListener('daylight:workspace-ready', function () { scheduleSnapshot(2200); });
  document.addEventListener('daylight:canvas-revealed', function () { scheduleSnapshot(500); });
  window.addEventListener('pagehide', saveFirstPaint);
  document.addEventListener('daylight:settings-committed', function () { writeIdentity(); scheduleSnapshot(1200); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveFirstPaint(); });
  window.addEventListener('resize', function () { scheduleSnapshot(2500); });

  /* Early cache render: do not wait for the Supabase round trip. The saved
     session in storage names the account; if a cache for that account exists
     (and this build wrote it) the calendar is rendered from it now. */
  (function earlyCacheRender() {
    if (recovery) return;
    try {
      var stored = JSON.parse(localStorage.getItem('sb-pqnhcxtbaadzchtfufit-auth-token') || 'null');
      var hinted = stored && stored.user && stored.user.id ? stored.user : null;
      if (hinted) warmWorkspace(hinted, 0);
    } catch (e) { console.warn('Early cache render skipped', e); }
  })();

  /* Resolve the session before constructing any login UI.
     Returning users never build the login screen at all. */
  if (!client) {
    showSignedOut();
    toast('Supabase could not load. Check your connection and reload.');
    return;
  }
  /* One row per device: every browser keeps a stable random device id and tells the server which sign-in belongs to
     it, so signing in again from the same browser refreshes that device's row instead of adding another. Best effort:
     if the server function is not installed yet, or the call fails, nothing else is affected. */
  var deviceRegistered = false;
  function deviceId() {
    try {
      var id = localStorage.getItem('daylight-device-id');
      if (id && /^[A-Za-z0-9-]{16,64}$/.test(id)) return id;
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      localStorage.setItem('daylight-device-id', id);
      return id;
    } catch (e) { return null; }
  }
  function registerDevice() {
    if (deviceRegistered || !client || typeof client.rpc !== 'function') return;
    var id = deviceId();
    if (!id) return;
    deviceRegistered = true;
    var label = '';
    try { label = (window.daylightSessionDevice ? window.daylightSessionDevice(navigator.userAgent).label : ''); } catch (e) {}
    try {
      Promise.resolve(client.rpc('daylight_register_device', { p_device_id: id, p_label: label })).then(function () {}, function () {});
    } catch (e) {}
  }
  client.auth.onAuthStateChange(function (event, session) {
    if (event === 'SIGNED_OUT') deviceRegistered = false;
    if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && !recovery) setTimeout(registerDevice, 0);
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') { if (session) authBlockedUntil = 0; }
    if (event === 'PASSWORD_RECOVERY') {
      recovery = true;
      loading = true; user = null;
      authState.mode = 'forgot-new';
      document.getElementById('app').hidden = true;
      renderAuth();
      document.body.classList.remove('booting');
      return;
    }
    if (event === 'SIGNED_OUT') {
      if (signingInEmail) return;   /* dropping a cached session of another account on purpose, mid sign-in: the form stays as it is */
      showSignedOut();
      return;
    }
    if (session && session.user && !recovery) {
      if (signingInEmail && String(session.user.email || '').toLowerCase() !== signingInEmail) return;   /* a different cached session while other credentials are being submitted */
      /* already signed in on the sign-in / sign-up page: go straight to the app */
      if (window.daylightRoute && window.daylightRoute.goDashboard()) return;
      setTimeout(function () { loadForUser(session.user); },0);
    }
  });
  /* Session rehydration is the only startup decision. Do not paint Login
     while a saved token is being restored or its workspace is loading. */
  var restoreTries = 0;
  function restoreSession() {
    client.auth.getSession().then(function (result) {
      if (recovery) return;
      var account = result.data && result.data.session && result.data.session.user;
      if (result.error && !account && restoreTries < 3 && hasStoredSession()) {
        /* an ERROR (a dropped connection while the saved sign-in was being refreshed) is not "signed out": try again before ever showing the login page */
        restoreTries++; setTimeout(restoreSession, 1200 * restoreTries); return;
      }
      if (result.error || !account) {
        if (!user) showSignedOut();
        return;
      }
      if (signingInEmail && String(account.email || '').toLowerCase() !== signingInEmail) return;
      if (window.daylightRoute && window.daylightRoute.goDashboard()) return;
      loadForUser(account);
    }).catch(function () {
      if (recovery) return;
      if (restoreTries < 3 && hasStoredSession()) { restoreTries++; setTimeout(restoreSession, 1200 * restoreTries); return; }
      if (!user) showSignedOut();
    });
  }
  function hasStoredSession() { try { return !!JSON.parse(localStorage.getItem('sb-pqnhcxtbaadzchtfufit-auth-token') || 'null'); } catch (e) { return false; } }
  restoreSession();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && user && !loading) saveWorkspace();
  });
  window.addEventListener('online', function () { if (user && !loading) changesQueued(); });
})();

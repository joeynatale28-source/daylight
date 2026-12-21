/* Shelf attachments for events.
   An event can carry files that live in Shelf (Daylight and Shelf share one Supabase project and one login). An attachment is only a
   reference: { id: <shelf_files.id>, name, mime, size, source: "shelf" }. No bytes are copied, so removing an attachment from an event
   never touches the file in Shelf, and opening one fetches a fresh short-lived link from Shelf's private storage with the user's session.

   Public hooks (called from app.js):
     daylightCopyAttachments(ev)                  -> a fresh array for an editor draft / duplicate
     daylightMountAttachments(afterField, f, dirty) -> adds the "Attachments" field to the event editor
     daylightAttachmentRows(ev, readOnly)         -> popover rows (HTML)
     daylightWireAttachments(popover, ev)         -> click handlers for those rows
     daylightShelfPicker({ selected, onDone })    -> the Shelf file picker dialog */
(function () {
  "use strict";
  var BUCKET = "shelf-files";

  function client() { return window.daylightCloud && window.daylightCloud.client; }
  function ready() { return Promise.resolve(window.daylightCloud && window.daylightCloud.ensureSession ? window.daylightCloud.ensureSession() : null); }
  function html(s) { var t = document.createElement("template"); t.innerHTML = s.trim(); return t.content.firstChild; }
  function sizeText(n) {
    n = Number(n) || 0;
    if (n < 1024) return n ? n + " B" : "";
    if (n < 1048576) return Math.round(n / 1024) + " KB";
    if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace(/\.0$/, "") + " MB";
    return (n / 1073741824).toFixed(1) + " GB";
  }
  function iconFor(a) { return /^image\//.test(a.mime || "") || /\.(png|jpe?g|gif|webp|heic|svg)$/i.test(a.name || "") ? "fileImage" : "file"; }
  function clean(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (a) {
      if (a && /^[0-9a-f-]{36}$/i.test(String(a.id || ""))) out.push({ id: String(a.id).toLowerCase(), name: String(a.name || "File"), mime: String(a.mime || ""), size: Number(a.size) || 0, owner: /^[0-9a-f-]{36}$/i.test(String(a.owner || "")) ? String(a.owner).toLowerCase() : "", source: "shelf" });
    });
    return out;
  }
  /* Thumbnails come from Shelf's own thumbnail bucket (owner/id.webp), as signed links; a missing thumbnail just keeps the icon. */
  async function thumbs(items) {
    var c = client(), map = {};
    var want = items.filter(function (x) { return x.owner && (/^image\//.test(x.mime || "") || /\.(png|jpe?g|gif|webp|heic)$/i.test(x.name || "")); });
    if (!c || !want.length) return map;
    try {
      var r = await c.storage.from("shelf-thumbs").createSignedUrls(want.map(function (x) { return x.owner + "/" + x.id + ".webp"; }), 600);
      (r.data || []).forEach(function (d, i) { if (d && d.signedUrl && !d.error) map[want[i].id] = d.signedUrl; });
    } catch (e) {}
    return map;
  }
  function putThumb(host, url) {
    if (!host || !url) return;
    var img = new Image(); img.alt = ""; img.decoding = "async";
    img.onload = function () { host.classList.add("has-thumb"); host.innerHTML = ""; host.appendChild(img); };
    img.src = url;
  }
  /* fills the icon slot of each row/chip with its thumbnail when Shelf has one */
  function applyThumbs(root, sel, atts) {
    thumbs(atts).then(function (m) {
      var rows = root.querySelectorAll(sel);
      for (var i = 0; i < rows.length; i++) { var a = atts[i]; if (a && m[a.id]) putThumb(rows[i].querySelector(".dl-att-ic"), m[a.id]); }
    });
  }
  window.daylightCopyAttachments = function (ev) { return clean(ev && ev.attachments); };

  /* ---------- the in-app viewer: preview inside Daylight, with download / open-in-tab ---------- */
  var MIME_BY_EXT = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", txt: "text/plain", md: "text/plain", csv: "text/plain", json: "text/plain", log: "text/plain", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav" };
  function kindOf(name, mime) {
    var ext = (String(name).split(".").pop() || "").toLowerCase();
    var m = (mime && mime !== "application/octet-stream" ? mime : MIME_BY_EXT[ext]) || mime || "";
    if (/^image\/(png|jpe?g|gif|webp|svg\+xml|avif|bmp)$/.test(m)) return { k: "image", m: m };
    if (m === "application/pdf") return { k: "pdf", m: m };
    if (/^text\//.test(m) || /^application\/json$/.test(m)) return { k: "text", m: m };
    if (/^video\/(mp4|webm|quicktime)$/.test(m)) return { k: "video", m: m };
    if (/^audio\//.test(m)) return { k: "audio", m: m };
    return { k: "none", m: m };
  }
  var viewerOpen = null;
  async function lookup(a) {
    var c = client(); await ready();
    if (!c) throw new Error("not signed in");
    var q = await c.from("shelf_files").select("storage_path,name,mime,size,owner,trashed_at,ready").eq("id", a.id).maybeSingle();
    if (q.error) throw q.error;
    if (!q.data || q.data.trashed_at || !q.data.ready) throw new Error("gone");
    return { c: c, row: q.data };
  }
  async function signed(c, path, download) {
    var s = await c.storage.from(BUCKET).createSignedUrl(path, 300, download ? { download: download } : undefined);
    if (s.error || !s.data || !s.data.signedUrl) throw (s.error || new Error("no link"));
    return s.data.signedUrl;
  }
  function openViewer(list, index) {
    list = clean(list); if (!list.length) return;
    if (viewerOpen) viewerOpen.close();
    var i = Math.max(0, Math.min(index || 0, list.length - 1)), seq = 0, blobUrl = "", cur = null;
    var bd = html('<div class="backdrop"></div>');
    var dlg = html('<div class="dialog dl-viewer" role="dialog" aria-modal="true" aria-label="File viewer" tabindex="-1"></div>');
    dlg.innerHTML =
      '<div class="dialog-head dl-v-head"><span class="dl-v-ic"></span><span class="dl-v-title"><span class="dl-v-name"></span><span class="dl-v-sub"></span></span>' +
      '<span class="dl-v-actions"><button class="icon-btn" data-prev title="Previous" aria-label="Previous attachment">' + icon("chevL", 17) + '</button><button class="icon-btn" data-next title="Next" aria-label="Next attachment">' + icon("chevR", 17) + '</button>' +
      '<button class="btn-ghost dl-v-btn" data-tab title="Open in a new tab">' + icon("external", 15) + '<span>Open</span></button><button class="btn-primary dl-v-btn" data-dl title="Download">' + icon("download", 15) + '<span>Download</span></button>' +
      '<button class="icon-btn" data-x title="Close" aria-label="Close">' + icon("x", 17) + "</button></span></div>" +
      '<div class="dl-v-body"></div>';
    bd.appendChild(dlg); overlayRoot.appendChild(bd);
    var nameEl = dlg.querySelector(".dl-v-name"), subEl = dlg.querySelector(".dl-v-sub"), icEl = dlg.querySelector(".dl-v-ic"), body = dlg.querySelector(".dl-v-body");
    var prev = dlg.querySelector("[data-prev]"), next = dlg.querySelector("[data-next]"), dlBtn = dlg.querySelector("[data-dl]"), tabBtn = dlg.querySelector("[data-tab]");
    function freeBlob() { if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = ""; } }
    function close() { freeBlob(); document.removeEventListener("keydown", onKey, true); viewerOpen = null; daylightExit(bd); }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "ArrowLeft" && list.length > 1 && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { go(-1); }
      else if (e.key === "ArrowRight" && list.length > 1 && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { go(1); }
    }
    document.addEventListener("keydown", onKey, true);
    bd.addEventListener("mousedown", function (e) { if (e.target === bd) close(); });
    dlg.querySelector("[data-x]").addEventListener("click", close);
    viewerOpen = { close: close };
    function go(d) { i = (i + d + list.length) % list.length; show(); }
    prev.addEventListener("click", function () { go(-1); }); next.addEventListener("click", function () { go(1); });
    function msg(text, withDl) {
      body.innerHTML = "";
      var d = document.createElement("div"); d.className = "dl-v-msg"; d.textContent = text; body.appendChild(d);
    }
    dlBtn.addEventListener("click", async function () {
      if (!cur) return;
      try {
        var url = await signed(cur.c, cur.row.storage_path, cur.row.name || list[i].name);
        var a = document.createElement("a"); a.href = url; a.download = cur.row.name || list[i].name; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
      } catch (e) { toast("Couldn\u2019t download the file from Shelf"); }
    });
    tabBtn.addEventListener("click", async function () {
      if (!cur) return;
      var w = window.open("", "_blank");
      try { var url = await signed(cur.c, cur.row.storage_path); if (w) { try { w.opener = null; } catch (e) {} w.location.href = url; } else window.location.href = url; }
      catch (e) { if (w) w.close(); toast("Couldn\u2019t open the file from Shelf"); }
    });
    async function show() {
      var my = ++seq, a = list[i]; cur = null; freeBlob();
      nameEl.textContent = a.name; nameEl.title = a.name; subEl.textContent = [sizeText(a.size), list.length > 1 ? (i + 1) + " of " + list.length : ""].filter(Boolean).join(" \u00b7 ");
      icEl.innerHTML = icon(iconFor(a), 20);
      prev.hidden = next.hidden = list.length < 2; dlBtn.disabled = tabBtn.disabled = true;
      body.innerHTML = '<div class="dl-v-msg">Loading\u2026</div>';
      try {
        var L = await lookup(a); if (my !== seq) return;
        cur = L; dlBtn.disabled = tabBtn.disabled = false;
        var row = L.row, kd = kindOf(row.name || a.name, row.mime || a.mime);
        nameEl.textContent = row.name || a.name; if (row.size) subEl.textContent = [sizeText(row.size), list.length > 1 ? (i + 1) + " of " + list.length : ""].filter(Boolean).join(" \u00b7 ");
        if (kd.k === "none") {
          var tm = await thumbs([{ id: a.id, owner: row.owner, mime: "image/", name: row.name }]); if (my !== seq) return;
          body.innerHTML = '<div class="dl-v-card"><div class="dl-v-big"></div><div class="dl-v-cardname"></div><div class="dl-v-cardsub">No preview for this file type. Download it to open it.</div></div>';
          body.querySelector(".dl-v-cardname").textContent = row.name || a.name;
          body.querySelector(".dl-v-big").innerHTML = icon(iconFor(a), 40);
          if (tm[a.id]) { var big = body.querySelector(".dl-v-big"); var im = new Image(); im.onload = function () { big.classList.add("has-thumb"); big.innerHTML = ""; big.appendChild(im); }; im.src = tm[a.id]; }
          return;
        }
        var url = await signed(L.c, row.storage_path); if (my !== seq) return;
        if (kd.k === "image") {
          body.innerHTML = '<div class="dl-v-media"><img alt=""></div>'; var img = body.querySelector("img"); img.alt = row.name || a.name;
          img.onerror = function () { msg("This image couldn\u2019t be previewed. Use Download to open it."); };
          img.src = url;
        } else if (kd.k === "video" || kd.k === "audio") {
          body.innerHTML = '<div class="dl-v-media"><' + kd.k + ' controls preload="metadata"></' + kd.k + '></div>'; body.querySelector(kd.k).src = url;
        } else {
          var r = await fetch(url); if (!r.ok) throw new Error("fetch"); if (my !== seq) return;
          if (kd.k === "text") {
            var txt = await r.text(); if (my !== seq) return;
            body.innerHTML = '<pre class="dl-v-text"></pre>'; body.querySelector("pre").textContent = txt.length > 400000 ? txt.slice(0, 400000) + "\n\n\u2026 (preview truncated, download for the full file)" : txt;
          } else {
            var blob = await r.blob(); if (my !== seq) return;
            blobUrl = URL.createObjectURL(new Blob([blob], { type: kd.m }));
            body.innerHTML = '<iframe class="dl-v-frame" title="Preview"></iframe>'; var fr = body.querySelector("iframe"); function back() { try { if (document.activeElement === fr) { fr.blur(); dlg.focus({ preventScroll: true }); } } catch (e) {} } fr.addEventListener("load", function () { back(); setTimeout(back, 150); setTimeout(back, 600); }); fr.src = blobUrl;
          }
        }
      } catch (err) {
        if (my !== seq) return;
        msg(err && err.message === "gone" ? "That file is no longer in Shelf." : "Couldn\u2019t load the file from Shelf. Check your connection and try again.");
      }
    }
    show();
    setTimeout(function () { var x = dlg.querySelector("[data-x]"); if (x) x.focus(); }, 60);
  }
  function openFile(a, list) { var l = clean(list && list.length ? list : [a]); var idx = 0; l.forEach(function (x, n) { if (x.id === a.id) idx = n; }); openViewer(l, idx); }
  window.daylightOpenShelfFile = openFile;

  /* ---------- the picker ---------- */
  var pickerOpen = null;
  window.daylightShelfPicker = function (opts) {
    if (pickerOpen) return;
    opts = opts || {};
    var picked = {};   /* id -> attachment, for this session of the picker */
    var already = {};
    clean(opts.selected).forEach(function (a) { already[a.id] = true; });
    var crumbs = [{ id: null, name: "Shelf Drive" }];   /* the folder trail */
    var query = "", lib = "drive", albumsMode = false;
    var seq = 0, timer = 0;

    var bd = html('<div class="backdrop"></div>');
    var dlg = html('<div class="dialog dl-std dl-shelf-picker" role="dialog" aria-modal="true" aria-label="Attach from Shelf"></div>');
    dlg.innerHTML =
      '<div class="dialog-head"><span class="dialog-title">Attach from Shelf</span><button class="icon-btn" data-x title="Close" aria-label="Close">' + icon("x", 17) + "</button></div>" +
      '<div class="dialog-body">' +
        '<div class="dl-sp-tabs" role="tablist"><button type="button" role="tab" class="dl-sp-tab is-on" data-lib="drive" aria-selected="true">Drive</button><button type="button" role="tab" class="dl-sp-tab" data-lib="photos" aria-selected="false">Photos</button><button type="button" role="tab" class="dl-sp-tab" data-lib="albums" aria-selected="false">Albums</button></div>' +
        '<div class="dl-sp-search">' + icon("search", 16) + '<input class="text-input" type="search" placeholder="Search Shelf" aria-label="Search Shelf files" autocomplete="off"></div>' +
        '<div class="dl-sp-trail" aria-label="Folder"></div>' +
        '<div class="dl-sp-list" role="listbox" aria-multiselectable="true"></div>' +
      "</div>" +
      '<div class="dialog-foot"><span class="dl-sp-count"></span><button class="btn-ghost" data-cancel>Cancel</button><button class="btn-primary" style="margin-left:0" data-ok disabled>Attach</button></div>';
    bd.appendChild(dlg);
    overlayRoot.appendChild(bd);
    pickerOpen = bd;
    var input = dlg.querySelector("input"), trail = dlg.querySelector(".dl-sp-trail"), list = dlg.querySelector(".dl-sp-list");
    var okBtn = dlg.querySelector("[data-ok]"), countEl = dlg.querySelector(".dl-sp-count");

    function close() {
      document.removeEventListener("keydown", onKey, true);
      pickerOpen = null;
      if (window.daylightExit) window.daylightExit(bd); else bd.remove();
    }
    function onKey(e) {
      if (e.key === "Escape" && overlayRoot.lastElementChild === bd) { e.preventDefault(); e.stopPropagation(); close(); }
    }
    document.addEventListener("keydown", onKey, true);
    bd.addEventListener("mousedown", function (e) { if (e.target === bd) close(); });
    dlg.querySelector("[data-x]").addEventListener("click", close);
    dlg.querySelector("[data-cancel]").addEventListener("click", close);
    okBtn.addEventListener("click", function () {
      var chosen = Object.keys(picked).map(function (k) { return picked[k]; });
      close();
      if (chosen.length && opts.onDone) opts.onDone(chosen);
    });

    function updateFoot() {
      var n = Object.keys(picked).length;
      okBtn.disabled = n === 0;
      okBtn.textContent = n > 1 ? "Attach " + n + " files" : "Attach";
      countEl.textContent = n ? n + " selected" : "";
    }
    function note(text) { list.innerHTML = ""; var d = document.createElement("div"); d.className = "dl-sp-note"; d.textContent = text; list.appendChild(d); }

    function row(kind, item) {
      var isFolder = kind === "folder" || kind === "album";
      var on = !isFolder && (picked[item.id] || already[item.id]);
      var b = html('<button type="button" class="dl-sp-row' + (isFolder ? " is-folder" : "") + (on ? " is-on" : "") + '" role="' + (isFolder ? "button" : "option") + '"' + (isFolder ? "" : ' aria-selected="' + (!!on) + '"') + (already[item.id] ? " disabled" : "") + ">" +
        '<span class="dl-sp-ic">' + icon(kind === "album" ? "fileImage" : isFolder ? "folder" : iconFor(item), 18) + "</span>" +
        '<span class="dl-sp-name"></span>' +
        (isFolder ? '<span class="dl-sp-meta">' + (kind === "album" ? (item.count + (item.count === 1 ? " photo" : " photos")) + " " : "") + icon("chevR", 15) + "</span>" : '<span class="dl-sp-meta">' + (already[item.id] ? "Attached" : sizeText(item.size)) + '</span><span class="dl-sp-check" aria-hidden="true">' + icon("check", 14) + "</span>") +
        "</button>");
      b.querySelector(".dl-sp-name").textContent = item.name;
      b.title = item.name;
      b.addEventListener("click", function () {
        if (isFolder) { query = ""; input.value = ""; crumbs.push({ id: item.id, name: item.name, album: kind === "album" }); load(); return; }
        if (already[item.id]) return;
        if (picked[item.id]) { delete picked[item.id]; b.classList.remove("is-on"); b.setAttribute("aria-selected", "false"); }
        else { picked[item.id] = { id: item.id, name: item.name, mime: item.mime || "", size: Number(item.size) || 0, owner: item.owner || "", source: "shelf" }; b.classList.add("is-on"); b.setAttribute("aria-selected", "true"); }
        updateFoot();
      });
      return b;
    }
    function drawTrail() {
      trail.innerHTML = "";
      if ((query && lib !== "albums") || lib === "photos") { var s = document.createElement("span"); s.className = "dl-sp-crumb is-here"; s.textContent = query ? "Search results" : "All photos"; trail.appendChild(s); return; }
      crumbs.forEach(function (c, i) {
        var last = i === crumbs.length - 1;
        var b = document.createElement(last ? "span" : "button");
        b.className = "dl-sp-crumb" + (last ? " is-here" : ""); b.textContent = c.name;
        if (!last) { b.type = "button"; b.addEventListener("click", function () { crumbs = crumbs.slice(0, i + 1); load(); }); }
        trail.appendChild(b);
        if (!last) { var sep = document.createElement("span"); sep.className = "dl-sp-sep"; sep.innerHTML = icon("chevR", 13); trail.appendChild(sep); }
      });
    }
    async function load() {
      var my = ++seq;
      drawTrail();
      note("Loading\u2026");
      try {
        var c = client(); await ready();
        if (!c) throw new Error("not signed in");
        var folderId = crumbs[crumbs.length - 1].id, inAlbum = !!crumbs[crumbs.length - 1].album;
        var like = query ? "%" + query.replace(/[%_\\]/g, function (m) { return "\\" + m; }) + "%" : "";
        var cols = "id,name,mime,size,folder_id,owner", folders = [], files = [], kindOfFolder = "folder";
        function chk(r) { if (r.error) throw r.error; return r.data || []; }
        if (lib === "albums") {
          kindOfFolder = "album";
          if (!inAlbum) {
            var al = chk(await c.from("shelf_albums").select("id,name").order("name").limit(200));
            var links = chk(await c.from("shelf_album_photos").select("album_id,file_id").limit(5000));
            var cnt = {}; links.forEach(function (l) { cnt[l.album_id] = (cnt[l.album_id] || 0) + 1; });
            folders = al.filter(function (a) { return !like || a.name.toLowerCase().indexOf(query.toLowerCase()) >= 0; }).map(function (a) { return { id: a.id, name: a.name, count: cnt[a.id] || 0 }; });
          } else {
            var ids = chk(await c.from("shelf_album_photos").select("file_id").eq("album_id", folderId).limit(1000)).map(function (l) { return l.file_id; });
            if (ids.length) {
              var fq2 = c.from("shelf_files").select(cols).is("trashed_at", null).eq("ready", true).in("id", ids);
              if (like) fq2 = fq2.ilike("name", like);
              files = chk(await fq2.order("name").limit(300));
            }
          }
        } else {
          var fq = c.from("shelf_folders").select("id,name").is("trashed_at", null);
          var lq = c.from("shelf_files").select(cols).is("trashed_at", null).eq("ready", true).eq("library", lib);
          if (query) { fq = fq.ilike("name", like); lq = lq.ilike("name", like); }
          else if (lib === "drive") {
            fq = folderId ? fq.eq("parent_id", folderId) : fq.is("parent_id", null);
            lq = folderId ? lq.eq("folder_id", folderId) : lq.is("folder_id", null);
          }
          var res = await Promise.all([fq.order("name").limit(100), lq.order("name").limit(300)]);
          folders = lib === "photos" ? [] : chk(res[0]); files = chk(res[1]);
        }
        if (my !== seq) return;
        list.innerHTML = "";
        if (!folders.length && !files.length) { note(query ? "No Shelf files match \u201c" + query + "\u201d" : lib === "photos" ? "No photos in Shelf" : lib === "albums" && !inAlbum ? "No albums in Shelf" : "This folder is empty"); return; }
        folders.forEach(function (f) { list.appendChild(row(kindOfFolder, f)); });
        var rowsByFile = {};
        files.forEach(function (f) { var r = row("file", f); rowsByFile[f.id] = r; list.appendChild(r); });
        if (lib !== "drive" || files.some(function (f) { return /^image\//.test(f.mime || ""); })) {
          var m = await thumbs(files);
          if (my !== seq) return;
          Object.keys(m).forEach(function (id) { var r = rowsByFile[id]; if (r) putThumb(r.querySelector(".dl-sp-ic"), m[id]); });
        }
      } catch (err) {
        if (my !== seq) return;
        note("Couldn\u2019t load your Shelf files. Check your connection and try again.");
        console.error("Shelf picker:", err);
      }
    }
    dlg.querySelectorAll(".dl-sp-tab").forEach(function (t) {
      t.addEventListener("click", function () {
        if (lib === t.dataset.lib) return;
        lib = t.dataset.lib; crumbs = [{ id: null, name: lib === "photos" ? "Shelf Photos" : lib === "albums" ? "Shelf Albums" : "Shelf Drive" }]; query = ""; input.value = "";
        dlg.querySelectorAll(".dl-sp-tab").forEach(function (o) { var on = o === t; o.classList.toggle("is-on", on); o.setAttribute("aria-selected", on); });
        load();
      });
    });
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { query = input.value.trim(); load(); }, 200);
    });
    updateFoot(); load();
    setTimeout(function () { input.focus(); }, 60);
  };

  /* ---------- the editor field ---------- */
  window.daylightMountAttachments = function (afterField, f, dirty) {
    if (!afterField || !afterField.parentNode) return;
    f.attachments = clean(f.attachments);
    var field = html('<div class="field dl-att-field"><label>Attachments</label><div class="dl-att-list"></div><button type="button" class="dl-att-add">' + icon("paperclip", 15) + "<span>Attach from Shelf</span></button></div>");
    afterField.parentNode.insertBefore(field, afterField.nextSibling);
    var listEl = field.querySelector(".dl-att-list"), addBtn = field.querySelector(".dl-att-add");
    function draw() {
      listEl.innerHTML = "";
      f.attachments.forEach(function (a) {
        var chip = html('<div class="dl-att-chip"><span class="dl-att-ic">' + icon(iconFor(a), 16) + '</span><span class="dl-att-name"></span><span class="dl-att-size"></span><button type="button" class="dl-att-x" aria-label="Remove attachment" title="Remove from event">' + icon("x", 14) + "</button></div>");
        chip.querySelector(".dl-att-name").textContent = a.name; chip.querySelector(".dl-att-name").title = a.name;
        chip.querySelector(".dl-att-size").textContent = sizeText(a.size);
        chip.querySelector(".dl-att-x").addEventListener("click", function () {
          f.attachments = f.attachments.filter(function (x) { return x.id !== a.id; }); dirty(); draw();
        });
        listEl.appendChild(chip);
      });
      listEl.hidden = !f.attachments.length;
      applyThumbs(listEl, ".dl-att-chip", f.attachments);
    }
    addBtn.addEventListener("click", function () {
      window.daylightShelfPicker({
        selected: f.attachments,
        onDone: function (chosen) {
          var have = {}; f.attachments.forEach(function (a) { have[a.id] = 1; });
          chosen.forEach(function (a) { if (!have[a.id]) f.attachments.push(a); });
          dirty(); draw();
        }
      });
    });
    draw();
  };

  /* ---------- the event detail ---------- */
  window.daylightAttachmentRows = function (ev, readOnly) {
    var list = clean(ev && ev.attachments);
    if (!list.length) return "";
    return '<div class="pop-row dl-att-pop"><span class="pop-ic">' + icon("paperclip", 18) + '</span><span class="pop-main">' + list.map(function (a) {
      return '<span class="dl-att-item" data-att="' + esc(a.id) + '"><button type="button" class="dl-att-open" title="Open ' + esc(a.name) + ' from Shelf"><span class="dl-att-ic">' + icon(iconFor(a), 16) + '</span><span class="dl-att-name">' + esc(a.name) + "</span></button>" +
        (readOnly ? "" : '<button type="button" class="dl-att-x" aria-label="Remove ' + esc(a.name) + ' from this event" title="Remove from event">' + icon("x", 14) + "</button>") + "</span>";
    }).join("") + "</span></div>";
  };
  window.daylightWireAttachments = function (pop, ev) {
    applyThumbs(pop, ".dl-att-item", clean(ev.attachments));
    pop.querySelectorAll(".dl-att-item").forEach(function (item) {
      var id = item.getAttribute("data-att");
      var att = clean(ev.attachments).filter(function (a) { return a.id === id; })[0];
      if (!att) return;
      item.querySelector(".dl-att-open").addEventListener("click", function (e) { e.stopPropagation(); openFile(att, clean(ev.attachments)); });
      var x = item.querySelector(".dl-att-x");
      if (x) x.addEventListener("click", function (e) {
        e.stopPropagation();
        /* removes the reference only: the file stays in Shelf */
        ev.attachments = clean(ev.attachments).filter(function (a) { return a.id !== id; });
        item.remove();
        var row = pop.querySelector(".dl-att-pop");
        if (row && !row.querySelector(".dl-att-item")) row.remove();
        if (window.daylightCloud && window.daylightCloud.save) window.daylightCloud.save();
        toast("Attachment removed");
      });
    });
  };

  /* ---------- styles: the app's own tokens, dialogs and buttons ---------- */
  var css = document.createElement("style");
  css.textContent = [
    ".dl-att-field .dl-att-list{display:flex;flex-direction:column;gap:6px;margin-bottom:8px}",
    ".dl-att-field .dl-att-list[hidden]{display:none}",
    ".dl-att-chip{display:flex;align-items:center;gap:10px;min-height:40px;padding:6px 6px 6px 12px;border-radius:var(--r-md,10px);background:var(--gray-2,var(--hover));border:1px solid var(--line)}",
    ".dl-att-ic{display:inline-flex;flex:none;color:var(--muted)}",
    ".dl-att-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px;font-weight:500}",
    ".dl-att-size{flex:none;color:var(--muted);font-size:12px}",
    ".dl-att-x{display:inline-grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;color:var(--muted);cursor:pointer;transition:background 120ms var(--ease-out),color 120ms var(--ease-out)}",
    ".dl-att-x:hover{background:var(--hover);color:var(--text)}",
    ".dl-att-x:focus-visible{outline:2px solid var(--accent);outline-offset:1px}",
    ".dl-att-add{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--text);font-size:13.5px;font-weight:500;cursor:pointer;transition:background 120ms var(--ease-out)}",
    ".dl-att-add:hover{background:var(--hover)}",
    ".dl-att-add:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
    ".dl-att-pop .pop-main{display:flex;flex-direction:column;gap:2px;margin-left:-6px}",
    ".dl-att-item{display:flex;align-items:center;gap:2px;min-width:0}",
    ".dl-att-open{display:flex;align-items:center;gap:8px;flex:1;min-width:0;padding:4px 8px;border-radius:8px;text-align:left;color:var(--text);cursor:pointer;transition:background 120ms var(--ease-out)}",
    ".dl-att-open:hover{background:var(--hover)}",
    ".dl-att-open:focus-visible{outline:2px solid var(--accent);outline-offset:1px}",
    ".dl-att-open .dl-att-name{font-size:14px}",
    ".dl-viewer:focus{outline:none}",
    ".dl-viewer{width:min(1040px,calc(100vw - 32px));height:min(780px,calc(100dvh - 32px));max-height:none}",
    ".dl-v-head{align-items:center;gap:12px;padding:14px 16px 12px 20px;border-bottom:1px solid var(--line)}",
    ".dl-v-ic{display:inline-flex;flex:none;color:var(--muted)}",
    ".dl-v-title{display:flex;flex-direction:column;min-width:0;flex:1}",
    ".dl-v-name{font-size:15px;font-weight:600;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".dl-v-sub{font-size:12px;color:var(--muted);min-height:15px}",
    ".dl-v-actions{display:flex;align-items:center;gap:6px;flex:none}",
    ".dl-v-btn{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px}",
    ".dl-v-btn[disabled]{opacity:.5}",
    ".dl-v-body{flex:1;min-height:0;display:flex;background:var(--gray-2,var(--hover));border-radius:0 0 var(--r-xl) var(--r-xl);overflow:hidden}",
    ".dl-v-msg{margin:auto;color:var(--muted);font-size:14px;padding:24px;text-align:center}",
    ".dl-v-media{flex:1;display:flex;align-items:center;justify-content:center;padding:20px;min-width:0;min-height:0}",
    ".dl-v-media img,.dl-v-media video{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px}",
    ".dl-v-media audio{width:min(480px,100%)}",
    ".dl-v-frame{flex:1;width:100%;border:0;background:#fff}",
    ".dl-v-text{flex:1;margin:0;padding:20px 24px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--text);background:var(--surface)}",
    ".dl-v-card{margin:auto;display:flex;flex-direction:column;align-items:center;gap:10px;padding:32px;text-align:center;max-width:380px}",
    ".dl-v-big{display:flex;align-items:center;justify-content:center;width:88px;height:88px;border-radius:20px;background:var(--surface);border:1px solid var(--line);color:var(--muted);overflow:hidden}",
    ".dl-v-big img{width:100%;height:100%;object-fit:cover}",
    ".dl-v-cardname{font-size:15px;font-weight:600;word-break:break-word}",
    ".dl-v-cardsub{font-size:13px;color:var(--muted)}",
    "@media (max-width:640px){.dl-v-btn span{display:none}.dl-v-btn{padding:0 10px}.dl-viewer{width:calc(100vw - 16px);height:calc(100dvh - 16px)}}",
    ".dl-shelf-picker{width:min(520px,calc(100vw - 32px))}",
    ".dl-shelf-picker .dialog-body{display:flex;flex-direction:column;gap:10px;min-height:0}",
    ".dl-sp-search{position:relative;display:flex;align-items:center}",
    ".dl-sp-search>svg{position:absolute;left:12px;color:var(--muted);pointer-events:none}",
    ".dl-sp-search input.text-input{padding-left:40px !important;width:100%}",
    ".dl-sp-tabs{display:flex;gap:4px}",
    ".dl-sp-tab{padding:5px 14px;border-radius:999px;color:var(--muted);font:inherit;font-weight:600;cursor:pointer;transition:background .12s var(--ease-out)}",
    ".dl-sp-tab:hover{background:var(--hover);color:var(--text)}",
    ".dl-sp-tab.is-on{background:var(--accent);color:var(--on-accent)}",
    ".dl-sp-trail{display:flex;align-items:center;flex-wrap:wrap;gap:2px;min-height:24px;font-size:12.5px;color:var(--muted)}",
    "button.dl-sp-crumb{padding:2px 6px;border-radius:6px;color:var(--muted);cursor:pointer}",
    "button.dl-sp-crumb:hover{background:var(--hover);color:var(--text)}",
    ".dl-sp-crumb.is-here{padding:2px 6px;color:var(--text);font-weight:600}",
    ".dl-sp-sep{display:inline-flex;color:var(--faint,var(--muted))}",
    ".dl-sp-list{display:flex;flex-direction:column;gap:2px;height:clamp(150px,calc(100vh - 380px),340px);overflow-y:auto;margin:0 -6px;padding:0 6px}",
    ".dl-sp-note{padding:36px 12px;text-align:center;color:var(--muted);font-size:13.5px}",
    ".dl-sp-row{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:6px 10px;border-radius:var(--r-md,10px);text-align:left;color:var(--text);cursor:pointer;transition:background 120ms var(--ease-out)}",
    ".dl-sp-row:hover{background:var(--hover)}",
    ".dl-sp-row:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}",
    ".dl-sp-row[disabled]{opacity:.55;cursor:default}",
    ".dl-sp-row.is-on{background:color-mix(in srgb,var(--accent) 12%,transparent)}",
    ".dl-sp-ic,.dl-att-ic{display:inline-flex;flex:none;align-items:center;justify-content:center;color:var(--muted)}",
    ".dl-sp-ic.has-thumb{width:36px;height:36px;border-radius:8px;overflow:hidden;background:var(--hover)}",
    ".dl-att-ic.has-thumb{width:28px;height:28px;border-radius:8px;overflow:hidden;background:var(--hover)}",
    ".dl-sp-ic.has-thumb img,.dl-att-ic.has-thumb img{width:100%;height:100%;object-fit:cover;display:block}",
    ".dl-sp-row.is-folder .dl-sp-ic{color:var(--accent)}",
    ".dl-sp-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}",
    ".dl-sp-meta{flex:none;display:inline-flex;color:var(--muted);font-size:12px}",
    ".dl-sp-check{display:none;flex:none;width:20px;height:20px;border-radius:50%;background:var(--accent);color:var(--on-accent,#fff);align-items:center;justify-content:center}",
    ".dl-sp-row.is-on .dl-sp-check{display:inline-flex}",
    ".dl-shelf-picker .dialog-foot{align-items:center}",
    ".dl-sp-count{margin-right:auto;color:var(--muted);font-size:13px}",
    "body.reduce-motion .dl-sp-row,body.reduce-motion .dl-att-open,body.reduce-motion .dl-att-x{transition:none}"
  ].join("\n");
  document.head.appendChild(css);
})();

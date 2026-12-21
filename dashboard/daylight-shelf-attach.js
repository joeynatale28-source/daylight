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
  /* Shelf's own document viewer (PDF reader, Word / Excel / PowerPoint reader), copied into dashboard/shelf-viewer and loaded the first time a file opens */
  var svP = null;
  var svCss = false;
  function viewerCss() {
    if (svCss) return; svCss = true;
    var base = new URL("shelf-viewer/", document.baseURI).href;
    ["viewer.css", "dlsv.css"].forEach(function (f) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = base + f; document.head.appendChild(l); });
  }
  function loadShelfViewer() {
    if (window.ShelfViewer) return Promise.resolve(window.ShelfViewer);
    if (!svP) svP = new Promise(function (res, rej) {
      var base = new URL("shelf-viewer/", document.baseURI).href;
      var sc = document.createElement("script"); sc.src = base + "viewer.js"; sc.onload = function () { window.ShelfViewer ? res(window.ShelfViewer) : rej(new Error("viewer")); }; sc.onerror = function () { svP = null; rej(new Error("viewer")); };
      document.head.appendChild(sc);
    });
    return svP;
  }
  var SVG = { x: '<path d="M6 6l12 12M18 6 6 18"/>', download: '<path d="M12 4v12m0 0-5-5m5 5 5-5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', chevL: '<path d="m15 6-6 6 6 6"/>', chevR: '<path d="m9 6 6 6-6 6"/>', file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>', image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>', pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 14h7M8.5 17.5h5"/>' };
  function sv(n, c) { return '<svg class="svg' + (c ? " " + c : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + SVG[n] + "</svg>"; }
  function typeLabel(k, m) { return { image: "Image", pdf: "PDF", text: "Text", video: "Video", audio: "Audio", doc: "Document" }[k] || (m || "File"); }
  function openViewer(list, index) {
    list = clean(list); if (!list.length) return;
    viewerCss();
    if (viewerOpen) viewerOpen.close(true);
    var i = Math.max(0, Math.min(index || 0, list.length - 1)), seq = 0, blobUrl = "", cur = null, ctl = null, info = false;
    var el = html('<div class="viewer dl-sv" role="dialog" aria-modal="true" aria-label="File viewer" tabindex="-1"></div>');
    document.body.appendChild(el);   /* above the whole app, like Shelf's full-screen viewer */
    function freeAll() { if (ctl) { try { ctl.destroy(); } catch (e) {} ctl = null; } if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = ""; } }
    function close(now) {
      freeAll(); document.removeEventListener("keydown", onKey, true); viewerOpen = null;
      var reduce = document.body.classList.contains("reduce-motion") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
      if (now === true || reduce) return el.remove();
      el.classList.add("closing"); el.style.pointerEvents = "none"; setTimeout(function () { el.remove(); }, 170);
    }
    viewerOpen = { close: close };
    function step(d) { var n = i + d; if (n < 0 || n >= list.length) return; i = n; show(); }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (ctl && ctl.key && ctl.key(e)) { e.stopPropagation(); return; }
      var tag = (e.target && e.target.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); step(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); step(1); }
    }
    document.addEventListener("keydown", onKey, true);
    async function download() {
      if (!cur) return;
      try {
        var url = await signed(cur.c, cur.row.storage_path, cur.row.name || list[i].name);
        var a = document.createElement("a"); a.href = url; a.download = cur.row.name || list[i].name; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
      } catch (e) { toast("Couldn\u2019t download the file from Shelf"); }
    }
    function noPrev(a, kd, text, dl) {
      return '<div class="no-prev"><div class="ring">' + sv(kd === "image" ? "image" : kd === "pdf" ? "pdf" : "file", "lg") + "</div><b></b><span></span>" + (dl ? '<button class="btn" data-v="download">' + sv("download") + "Download</button>" : "") + "</div>";
    }
    function frame(a, kd, row) {
      var meta = [sizeText(row ? row.size || a.size : a.size), list.length > 1 ? "File " + (i + 1) + " of " + list.length : ""].filter(Boolean).join(" \u00b7 ");
      var nb = function (d, cls, ic) { var y = list[i + d]; return '<button class="v-nav ' + cls + '" data-v="' + cls + '" aria-label="' + (d < 0 ? "Previous" : "Next") + ' file' + (y ? ": " + esc(y.name) : "") + '"' + (y ? "" : " disabled") + ">" + sv(ic) + "</button>"; };
      el.classList.toggle("with-info", info);
      el.innerHTML =
        '<div class="v-top"><button class="icon-btn" data-v="close" aria-label="Close" title="Close">' + sv("x") + '</button>' +
        '<div class="t"><b></b><span></span></div><span class="v-acts">' +
        '<button class="icon-btn" data-v="download" aria-label="Download" title="Download"' + (cur ? "" : " disabled") + ">" + sv("download") + "</button>" +
        '<button class="icon-btn' + (info ? " on" : "") + '" data-v="info" aria-label="' + (info ? "Hide info" : "Show info") + '" aria-pressed="' + info + '" title="' + (info ? "Hide info" : "Info") + '">' + sv("info") + "</button></span></div>" +
        '<div class="v-stage"><div data-stage class="no-prev"><div class="ring">' + sv("file", "lg") + "</div><b></b><span>Loading\u2026</span></div>" + (list.length > 1 ? nb(-1, "prev", "chevL") + nb(1, "next", "chevR") : "") + "</div>" +
        (info ? '<aside class="v-info"><h3>Info</h3><dl class="kv"><dt>Name</dt><dd class="i-name"></dd><dt>Size</dt><dd class="i-size"></dd><dt>Type</dt><dd class="i-type"></dd><dt>Location</dt><dd>Shelf</dd></dl></aside>' : "");
      el.querySelector(".t b").textContent = (row && row.name) || a.name; el.querySelector(".t span").textContent = meta;
      el.querySelector("[data-stage] b").textContent = (row && row.name) || a.name;
      if (info) { el.querySelector(".i-name").textContent = (row && row.name) || a.name; el.querySelector(".i-size").textContent = sizeText((row && row.size) || a.size) || "\u2014"; el.querySelector(".i-type").textContent = typeLabel(kd, (row && row.mime) || a.mime); }
    }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-v]");
      if (!b) { var c = e.target.classList; if (e.target === el || c.contains("v-stage") || c.contains("pdfv-scroll") || c.contains("pdfv-pages") || c.contains("docv-pages") || c.contains("pdfv-body")) close(); return; }
      var v = b.dataset.v;
      if (v === "close") close(); else if (v === "prev") step(-1); else if (v === "next") step(1);
      else if (v === "download") download();
      else if (v === "info") { info = !info; show(true); }
    });
    async function show(again) {
      var my = ++seq, a = list[i];
      if (!again) { cur = null; freeAll(); } else if (ctl) { /* the info panel toggled: keep the open document */ }
      var kind0 = kindOf(a.name, a.mime);
      if (again && cur) { return redraw(); }
      frame(a, kind0.k, null);
      try {
        var L = await lookup(a); if (my !== seq) return;
        cur = L; var row = L.row, kd = kindOf(row.name || a.name, row.mime || a.mime);
        cur.kd = kd; frame(a, kd.k, row);
        await fill(my, a, row, kd);
      } catch (err) {
        if (my !== seq) return;
        var st = el.querySelector("[data-stage]"); if (st) { st.querySelector("span").textContent = err && err.message === "gone" ? "That file is no longer in Shelf." : "Couldn\u2019t load the file from Shelf. Check your connection and try again."; }
      }
    }
    function redraw() { var a = list[i]; var keep = el.querySelector(".v-stage > :not(.v-nav)"); var st = keep; frame(a, cur.kd.k, cur.row); var holder = el.querySelector("[data-stage]"); if (holder && st) holder.replaceWith(st); if (ctl && ctl.reattach) ctl.reattach(); }
    async function fill(my, a, row, kd) {
      var st = el.querySelector("[data-stage]"); if (!st) return;
      var name = row.name || a.name, ext = (name.split(".").pop() || "").toLowerCase();
      function swap(html2) { var d = html(html2); st.replaceWith(d); st = d; return d; }
      try {
        if (kd.k === "image") {
          var url = await signed(cur.c, row.storage_path); if (my !== seq) return;
          var img = html('<img draggable="false" alt="">'); img.alt = name;
          img.onerror = function () { var n = html(noPrev(a, "image")); n.querySelector("b").textContent = name; n.querySelector("span").textContent = sizeText(row.size) + " \u00b7 This browser can\u2019t show this image format. Download it to open it."; n.insertAdjacentHTML("beforeend", ""); var bt = html('<button class="btn" data-v="download">' + sv("download") + "Download</button>"); n.appendChild(bt); img.replaceWith(n); };
          img.src = url; st.replaceWith(img); return;
        }
        if (kd.k === "video" || kd.k === "audio") {
          var u2 = await signed(cur.c, row.storage_path); if (my !== seq) return;
          if (kd.k === "video") { var vd = html('<video controls playsinline preload="metadata"></video>'); vd.src = u2; st.replaceWith(vd); }
          else { st.innerHTML = '<div class="ring">' + sv("file", "lg") + "</div><b></b><audio controls style=\"margin-top:12px\"></audio>"; st.querySelector("b").textContent = name; st.querySelector("audio").src = u2; }
          return;
        }
        var SVw = null, docFmt = "";
        if (kd.k === "pdf" || ["docx", "xlsx", "pptx", "odt", "ods", "odp", "csv", "rtf"].indexOf(ext) >= 0) {
          SVw = await loadShelfViewer(); if (my !== seq) return;
          docFmt = kd.k === "pdf" ? "" : (SVw.docFormat ? SVw.docFormat(name, row.mime || a.mime) : "");
        }
        if (kd.k === "pdf" || docFmt) {
          var u3 = await signed(cur.c, row.storage_path); if (my !== seq) return;
          var buf = await (await fetch(u3)).arrayBuffer(); if (my !== seq) return;
          var c2 = kd.k === "pdf" ? await SVw.mountPdf(buf, { name: name, toast: toast }) : await SVw.mountDoc(buf, { name: name, format: docFmt, toast: toast });
          if (my !== seq) { c2.destroy(); return; }
          if (ctl) ctl.destroy(); ctl = c2; ctl.id = a.id; st.replaceWith(ctl.root); await ctl.start(); return;
        }
        if (kd.k === "text" && Number(row.size || 0) <= 2 * 1048576) {
          var u4 = await signed(cur.c, row.storage_path); if (my !== seq) return;
          var tx = await (await fetch(u4)).text(); if (my !== seq) return;
          var pre = html('<pre class="text-view"></pre>'); pre.textContent = tx; st.replaceWith(pre); return;
        }
        st.innerHTML = '<div class="ring">' + sv("file", "lg") + "</div><b></b><span></span>";
        st.querySelector("b").textContent = name;
        st.querySelector("span").textContent = sizeText(row.size) + " \u00b7 No preview for this file type. Download it to open it.";
        st.appendChild(html('<button class="btn" data-v="download">' + sv("download") + "Download</button>"));
      } catch (e) {
        console.warn("Shelf viewer:", e);
        if (my !== seq) return;
        st = el.querySelector("[data-stage]") || st; if (st && st.isConnected) { st.querySelector("span") ? (st.querySelector("span").textContent = "Couldn\u2019t open this file here. Download it to open it.") : 0; if (!st.querySelector("[data-v=download]")) st.appendChild(html('<button class="btn" data-v="download">' + sv("download") + "Download</button>")); }
      }
    }
    show();
    setTimeout(function () { el.focus({ preventScroll: true }); }, 30);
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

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
      if (a && /^[0-9a-f-]{36}$/i.test(String(a.id || ""))) out.push({ id: String(a.id).toLowerCase(), name: String(a.name || "File"), mime: String(a.mime || ""), size: Number(a.size) || 0, source: "shelf" });
    });
    return out;
  }
  window.daylightCopyAttachments = function (ev) { return clean(ev && ev.attachments); };

  /* ---------- open a Shelf file (fresh link each time; the file is looked up by id, so a deleted file says so) ---------- */
  async function openFile(a) {
    var win = window.open("", "_blank");   /* opened inside the click so it is not blocked; pointed at the file once the link exists */
    try {
      var c = client(); await ready();
      if (!c) throw new Error("not signed in");
      var q = await c.from("shelf_files").select("storage_path,name,trashed_at,ready").eq("id", a.id).maybeSingle();
      if (q.error) throw q.error;
      if (!q.data || q.data.trashed_at || !q.data.ready) throw new Error("gone");
      var s = await c.storage.from(BUCKET).createSignedUrl(q.data.storage_path, 300);
      if (s.error || !s.data || !s.data.signedUrl) throw (s.error || new Error("no link"));
      if (win) { try { win.opener = null; } catch (e) {} win.location.href = s.data.signedUrl; }
      else window.location.href = s.data.signedUrl;
    } catch (err) {
      if (win) win.close();
      toast(err && err.message === "gone" ? "That file is no longer in Shelf" : "Couldn\u2019t open the file from Shelf");
    }
  }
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
    var query = "", lib = "drive";
    var seq = 0, timer = 0;

    var bd = html('<div class="backdrop"></div>');
    var dlg = html('<div class="dialog dl-std dl-shelf-picker" role="dialog" aria-modal="true" aria-label="Attach from Shelf"></div>');
    dlg.innerHTML =
      '<div class="dialog-head"><span class="dialog-title">Attach from Shelf</span><button class="icon-btn" data-x title="Close" aria-label="Close">' + icon("x", 17) + "</button></div>" +
      '<div class="dialog-body">' +
        '<div class="dl-sp-tabs" role="tablist"><button type="button" role="tab" class="dl-sp-tab is-on" data-lib="drive" aria-selected="true">Drive</button><button type="button" role="tab" class="dl-sp-tab" data-lib="photos" aria-selected="false">Photos</button></div>' +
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
      var isFolder = kind === "folder";
      var on = !isFolder && (picked[item.id] || already[item.id]);
      var b = html('<button type="button" class="dl-sp-row' + (isFolder ? " is-folder" : "") + (on ? " is-on" : "") + '" role="' + (isFolder ? "button" : "option") + '"' + (isFolder ? "" : ' aria-selected="' + (!!on) + '"') + (already[item.id] ? " disabled" : "") + ">" +
        '<span class="dl-sp-ic">' + icon(isFolder ? "folder" : iconFor(item), 18) + "</span>" +
        '<span class="dl-sp-name"></span>' +
        (isFolder ? '<span class="dl-sp-meta">' + icon("chevR", 15) + "</span>" : '<span class="dl-sp-meta">' + (already[item.id] ? "Attached" : sizeText(item.size)) + '</span><span class="dl-sp-check" aria-hidden="true">' + icon("check", 14) + "</span>") +
        "</button>");
      b.querySelector(".dl-sp-name").textContent = item.name;
      b.title = item.name;
      b.addEventListener("click", function () {
        if (isFolder) { query = ""; input.value = ""; crumbs.push({ id: item.id, name: item.name }); load(); return; }
        if (already[item.id]) return;
        if (picked[item.id]) { delete picked[item.id]; b.classList.remove("is-on"); b.setAttribute("aria-selected", "false"); }
        else { picked[item.id] = { id: item.id, name: item.name, mime: item.mime || "", size: Number(item.size) || 0, source: "shelf" }; b.classList.add("is-on"); b.setAttribute("aria-selected", "true"); }
        updateFoot();
      });
      return b;
    }
    function drawTrail() {
      trail.innerHTML = "";
      if (query || lib === "photos") { var s = document.createElement("span"); s.className = "dl-sp-crumb is-here"; s.textContent = query ? "Search results" : "All photos"; trail.appendChild(s); return; }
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
        var folderId = crumbs[crumbs.length - 1].id, folders = [], files = [];
        var fq = c.from("shelf_folders").select("id,name").is("trashed_at", null);
        var lq = c.from("shelf_files").select("id,name,mime,size,folder_id").is("trashed_at", null).eq("ready", true).eq("library", lib);
        if (query) {
          var like = "%" + query.replace(/[%_\\]/g, function (m) { return "\\" + m; }) + "%";
          fq = fq.ilike("name", like); lq = lq.ilike("name", like);
        } else if (lib === "photos") {
          /* photos are a flat library: no folders */
        } else {
          fq = folderId ? fq.eq("parent_id", folderId) : fq.is("parent_id", null);
          lq = folderId ? lq.eq("folder_id", folderId) : lq.is("folder_id", null);
        }
        var res = await Promise.all([fq.order("name").limit(100), lq.order("name").limit(200)]);
        if (my !== seq) return;
        if (res[0].error) throw res[0].error;
        if (res[1].error) throw res[1].error;
        folders = lib === "photos" ? [] : (res[0].data || []); files = res[1].data || [];
        list.innerHTML = "";
        if (!folders.length && !files.length) { note(query ? "No Shelf files match \u201c" + query + "\u201d" : (lib === "photos" ? "No photos in Shelf" : "This folder is empty")); return; }
        folders.forEach(function (f) { list.appendChild(row("folder", f)); });
        files.forEach(function (f) { list.appendChild(row("file", f)); });
      } catch (err) {
        if (my !== seq) return;
        note("Couldn\u2019t load your Shelf files. Check your connection and try again.");
        console.error("Shelf picker:", err);
      }
    }
    dlg.querySelectorAll(".dl-sp-tab").forEach(function (t) {
      t.addEventListener("click", function () {
        if (lib === t.dataset.lib) return;
        lib = t.dataset.lib; crumbs = [{ id: null, name: lib === "photos" ? "Shelf Photos" : "Shelf Drive" }];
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
    pop.querySelectorAll(".dl-att-item").forEach(function (item) {
      var id = item.getAttribute("data-att");
      var att = clean(ev.attachments).filter(function (a) { return a.id === id; })[0];
      if (!att) return;
      item.querySelector(".dl-att-open").addEventListener("click", function (e) { e.stopPropagation(); openFile(att); });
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
    ".dl-sp-list{display:flex;flex-direction:column;gap:2px;height:300px;overflow-y:auto;margin:0 -6px;padding:0 6px}",
    ".dl-sp-note{padding:36px 12px;text-align:center;color:var(--muted);font-size:13.5px}",
    ".dl-sp-row{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:6px 10px;border-radius:var(--r-md,10px);text-align:left;color:var(--text);cursor:pointer;transition:background 120ms var(--ease-out)}",
    ".dl-sp-row:hover{background:var(--hover)}",
    ".dl-sp-row:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}",
    ".dl-sp-row[disabled]{opacity:.55;cursor:default}",
    ".dl-sp-row.is-on{background:color-mix(in srgb,var(--accent) 12%,transparent)}",
    ".dl-sp-ic{display:inline-flex;flex:none;color:var(--muted)}",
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

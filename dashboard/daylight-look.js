/* One look for Daylight and Shelf.
   The theme (System, Light or Dark) and the accent color are shared with Shelf (drive.joeynatale.com): both apps keep the
   choice in a cookie on joeynatale.com, read it before they paint, and write it when you change it. So a theme picked in
   Shelf is the theme Daylight opens in, and the other way round. The workspace keeps a copy with the time it was picked
   (state.lookAt), so a change made on another device wins when it is newer than this device's cookie.
   Cookie: jn-look = "<system|light|dark>|<#RRGGBB or empty for the default blue>|<ms since 1970>".
   The accent rules are the same as Shelf's: the default is Daylight's blue; an accent too close to the background
   (white on Light, near-black on Dark) is replaced by the text color, so switches, selections and the today marker
   always stay visible. Primary buttons never use the accent. */
(function () {
  "use strict";
  var NAME = "jn-look";
  var ACCENTS = [["", "Blue", "#4C8DFF"], ["#2BB3A3", "Teal"], ["#4FAE5B", "Green"], ["#E0A23A", "Amber"], ["#E5534B", "Red"], ["#E5679C", "Pink"], ["#9B7BEF", "Purple"]];

  function read() {
    try {
      var m = document.cookie.match(/(?:^|;\s*)jn-look=([^;]*)/);
      if (!m) return null;
      var p = decodeURIComponent(m[1]).split("|");
      if (["system", "light", "dark"].indexOf(p[0]) === -1) return null;
      return { mode: p[0], accent: /^#[0-9A-Fa-f]{6}$/.test(p[1] || "") ? p[1].toUpperCase() : "", at: Number(p[2]) || 0 };
    } catch (e) { return null; }
  }
  function write(mode, accent, at) {
    try {
      var host = location.hostname, dom = /(^|\.)joeynatale\.com$/.test(host) ? "; domain=joeynatale.com" : "";
      document.cookie = NAME + "=" + encodeURIComponent([mode || "system", accent || "", at != null ? at : Date.now()].join("|")) +
        "; path=/; max-age=31536000; samesite=lax" + dom + (location.protocol === "https:" ? "; secure" : "");
    } catch (e) {}
  }
  function lum(hex) {
    var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ""); if (!m) return 0;
    var f = function (v) { v = parseInt(v, 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(m[1]) + 0.7152 * f(m[2]) + 0.0722 * f(m[3]);
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function onAccent(hex) { return 1.05 / (lum(hex) + 0.05) >= 3 ? "#FFFFFF" : "#141414"; }
  /* Paint the accent for the current theme. "" = Daylight's own blue from app.css. */
  function paint() {
    var root = document.documentElement, hex = state.accent || "";
    if (!hex) { root.style.removeProperty("--accent"); root.style.removeProperty("--on-accent"); root.removeAttribute("data-accent"); return; }
    var light = root.getAttribute("data-theme") === "light";
    var low = contrast(hex, light ? "#FFFFFF" : "#121212") < 1.6;
    var use = low ? (light ? "#171717" : "#E0E0E0") : hex;
    root.style.setProperty("--accent", use);
    root.style.setProperty("--on-accent", onAccent(use));
    root.setAttribute("data-accent", low ? "low" : "ok");
  }
  var baseApplyTheme = applyTheme;
  applyTheme = function () { baseApplyTheme.apply(this, arguments); paint(); };

  function same(c) { return c && c.mode === state.themeMode && (c.accent || "") === (state.accent || ""); }
  /* You changed the look here: remember it for this device and for Shelf. */
  function remember() {
    state.lookAt = Date.now();
    write(state.themeMode, state.accent, state.lookAt);
  }
  /* Take whichever is newer: this device's cookie (maybe set by Shelf) or the workspace's copy. */
  function adopt() {
    if (window.settingsState && settingsState.transactionActive) return false;
    var c = read();
    if (!c) { write(state.themeMode, state.accent, state.lookAt || 0); return false; }
    if (same(c)) return false;
    /* a tie goes to the cookie: whichever app you opened first sets the shared look */
    if ((state.lookAt || 0) > c.at) { write(state.themeMode, state.accent, state.lookAt); return false; }
    state.themeMode = c.mode; state.accent = c.accent; state.lookAt = c.at;
    applyTheme();
    var app = document.getElementById("app");
    if (app && !app.hidden && typeof renderAll === "function") { try { renderAll(false); } catch (e) {} }
    if (window.daylightCloud && daylightCloud.ready) daylightCloud.save();
    return true;
  }
  document.addEventListener("daylight:workspace-preview-ready", adopt);
  document.addEventListener("daylight:workspace-ready", adopt);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) adopt(); });
  window.addEventListener("focus", adopt);
  document.addEventListener("daylight:settings-committed", function () { var c = read(); if (!same(c)) remember(); });
  /* Signed out (the sign-in page): the device's shared look still applies. */
  (function () { var c = read(); if (c) { state.themeMode = c.mode; state.accent = c.accent; state.lookAt = c.at; } applyTheme(); })();

  /* Appearance → Accent color: the same seven colors (and custom) as Shelf. */
  var basePaneAppearance = paneAppearance;
  paneAppearance = function (pane) {
    basePaneAppearance.apply(this, arguments);
    var cur = (state.accent || "").toUpperCase();
    var known = ACCENTS.some(function (a) { return a[0] === cur; });
    var g = el('<div class="set-group dl-accent-group"><div class="set-group-title">Accent color</div>' +
      '<p class="set-helper" style="margin:0 0 12px">Used for switches, the selected item, today and focus rings. The same in Shelf.</p>' +
      '<div class="dl-accent-sw" role="radiogroup" aria-label="Accent color"></div></div>');
    var row = g.querySelector(".dl-accent-sw");
    function mark(hex) {
      row.querySelectorAll(".dl-sw").forEach(function (b) { var on = b.classList.contains("custom") ? !ACCENTS.some(function (a) { return a[0] === hex; }) : (b.dataset.v || "") === hex; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
      name.textContent = (ACCENTS.filter(function (a) { return a[0] === hex; })[0] || [0, "Custom " + hex])[1];
    }
    function pick(hex) {
      state.accent = hex; paint(); mark(hex);
      if (settingsState && settingsState.markDirty) settingsState.markDirty();
      try { renderSidebar(); renderView(false); } catch (e) {}
    }
    ACCENTS.forEach(function (a) {
      var hex = a[2] || a[0];
      var b = el('<button type="button" class="dl-sw" role="radio" title="' + a[1] + '" aria-label="' + a[1] + '" style="--sw:' + hex + ';--sw-check:' + onAccent(hex) + '">' + icon("check", 14) + "</button>");
      b.dataset.v = a[0];
      b.addEventListener("click", function () { pick(a[0]); });
      row.appendChild(b);
    });
    var custom = el('<label class="dl-sw custom" title="Custom color" style="--sw:' + (known ? "#888888" : cur) + ';--sw-check:' + onAccent(known ? "#888888" : cur) + '">' + icon("plus", 14) +
      '<input type="color" aria-label="Custom accent color" value="' + (known ? "#888888" : cur).toLowerCase() + '"></label>');
    custom.querySelector("input").addEventListener("input", function (e) { var v = e.target.value.toUpperCase(); custom.style.setProperty("--sw", v); custom.style.setProperty("--sw-check", onAccent(v)); pick(v); });
    row.appendChild(custom);
    var name = el('<span class="dl-sw-name"></span>');
    row.appendChild(name);
    mark(cur);
    var theme = pane.querySelector(".set-group");
    if (theme && theme.nextSibling) pane.insertBefore(g, theme.nextSibling); else pane.appendChild(g);
  };

  var css = document.createElement("style");
  css.textContent = [
    ".dl-accent-sw{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
    ".dl-accent-sw .dl-sw{position:relative;width:30px;height:30px;padding:0;border:0;flex:none;border-radius:50%;background:var(--sw)!important;display:inline-grid;place-items:center;color:transparent;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(127,127,140,.28);transition:transform 120ms var(--ease-out),box-shadow 120ms var(--ease-out)}",
    ".dl-accent-sw .dl-sw:hover{transform:scale(1.06)}",
    ".dl-accent-sw .dl-sw.on{color:var(--sw-check);box-shadow:0 0 0 2px var(--surface,var(--bg)),0 0 0 4px var(--text)}",
    ".dl-accent-sw .dl-sw.custom{color:var(--sw-check)}",
    ".dl-accent-sw .dl-sw.custom input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}",
    ".dl-sw:focus-visible,.dl-sw.custom:focus-within{outline:2px solid var(--text);outline-offset:3px}",
    ".dl-sw-name{margin-left:4px;font-size:13px;color:var(--muted)}",
    /* A low-contrast accent (white on Light) still reads on switches and the selected theme card. */
    ":root[data-accent=low] .switch input:checked ~ .track{box-shadow:inset 0 0 0 1.5px var(--text)}"
  ].join("");
  document.head.appendChild(css);

  window.daylightLook = { read: read, remember: remember, adopt: adopt, paint: paint };
})();

/* Daylight's side of the shared look (see look.js): the theme and accent are the account's, the same in Letter, Daylight and
   Shelf. Daylight keeps them in state.themeMode and state.accent ("" = Daylight's own blue), saves them with the rest of
   Settings, and adds the accent colors to Settings > Appearance. */
(function () {
  "use strict";
  var L = window.JNLook;
  if (typeof state.accent !== "string") state.accent = "";
  /* The workspace keeps its own copy of the theme, because AI assistants change it there (update_settings). "look" is the
     shared look that copy was saved with: when the two disagree, an assistant changed the theme and that is the newest pick.
     (A workspace saved before "look" existed is compared with the copy this device read last.) */
  var ws = { mode: "", look: "" }, assistantPick = "";

  var baseApplyTheme = applyTheme;
  applyTheme = function () { baseApplyTheme.apply(this, arguments); L.paint(state.accent); };

  function text() { var c = L.current(); return c ? [c.mode, c.accent, c.at].join("|") : ""; }
  L.connect({
    own: function () { return { mode: state.themeMode, accent: state.accent }; },
    apply: function (l) {
      state.themeMode = l.mode; state.accent = l.accent;
      applyTheme();
      var app = document.getElementById("app");
      if (app && !app.hidden) { try { renderAll(false); } catch (e) {} }
    },
    save: function (data) { return window.daylightCloud.updateProfileMetadata(data); },
    /* Settings previews a theme before you save it: nothing else changes the look meanwhile */
    busy: function () { return !!(window.settingsState && settingsState.transactionActive); }
  });

  function pick() {
    L.pick(state.themeMode, state.accent);
    ws = { mode: state.themeMode, look: text() };
    if (window.daylightCloud && daylightCloud.ready) daylightCloud.save();
  }
  document.addEventListener("daylight:settings-committed", function () {
    var c = L.current();
    if (!c || c.mode !== state.themeMode || c.accent !== (state.accent || "")) pick();
  });
  document.addEventListener("daylight:workspace-ready", function () { takeAssistantPick(); });
  function takeAssistantPick() {
    if (!assistantPick) return;
    state.themeMode = assistantPick; assistantPick = "";
    applyTheme(); pick();
  }

  window.daylightLook = {
    /* A workspace was read: its theme counts only when an assistant changed it, or when there is no shared look yet. */
    read: function (settings) {
      var mode = String(settings.themeMode || ""), look = String(settings.themeLook || ""), c = L.current();
      var known = ["dark", "light", "system"].indexOf(mode) !== -1;
      var was = look ? look.split("|")[0] : ws.mode;
      assistantPick = known && was && was !== mode ? mode : "";
      ws = { mode: known ? mode : state.themeMode, look: look };
      if (c) { state.themeMode = c.mode; state.accent = c.accent; }
      else if (known) state.themeMode = mode;
    },
    /* What the workspace saves. It changes only with a pick made here, so a theme picked in Letter or Shelf never leaves the calendar with unsaved changes. */
    saved: function () { if (!ws.mode) ws.mode = state.themeMode; return { themeMode: ws.mode, themeLook: ws.look }; },
    forget: function () { ws = { mode: "", look: "" }; assistantPick = ""; state.accent = ""; },
    account: function (account, fresh) { L.account(account.id, account.user_metadata, fresh); },
    takeAssistantPick: takeAssistantPick,
    signedOut: L.signedOut
  };

  /* Settings > Appearance > Accent color: the same colors as Shelf and Letter */
  var basePaneAppearance = paneAppearance;
  paneAppearance = function (pane) {
    basePaneAppearance.apply(this, arguments);
    var g = el('<div class="set-group"><div class="set-group-title">Accent color</div><div class="dl-accents" role="radiogroup" aria-label="Accent color"></div>' +
      '<p class="set-helper">Used for switches, today and focus rings. Theme and accent are the same in Letter, Daylight and Shelf.</p></div>');
    var row = g.querySelector(".dl-accents");
    function listed(hex) { return L.ACCENTS.some(function (a) { return a[0] === hex; }); }
    function mark() {
      var cur = state.accent || "";
      row.querySelectorAll(".dl-accent").forEach(function (b) {
        var on = b.dataset.v === undefined ? !listed(cur) : b.dataset.v === cur;
        b.classList.toggle("on", on);
        if (b.dataset.v !== undefined) b.setAttribute("aria-checked", String(on));
      });
      name.textContent = (L.ACCENTS.filter(function (a) { return a[0] === cur; })[0] || [0, "Custom " + cur])[1];
    }
    function choose(hex) {
      state.accent = hex; applyTheme(); mark();
      if (window.settingsState && settingsState.markDirty) settingsState.markDirty();
    }
    L.ACCENTS.forEach(function (a) {
      var hex = a[2] || a[0];
      var b = el('<button type="button" class="dl-accent" role="radio" title="' + a[1] + '" aria-label="' + a[1] + '" style="--sw:' + hex + ";--sw-check:" + L.onAccent(hex) + '">' + icon("check", 14) + "</button>");
      b.dataset.v = a[0];
      b.addEventListener("click", function () { choose(a[0]); });
      row.appendChild(b);
    });
    var own = listed(state.accent || "") ? "#888888" : state.accent;
    var custom = el('<label class="dl-accent custom" title="Custom color" style="--sw:' + own + ";--sw-check:" + L.onAccent(own) + '">' + icon("plus", 14) + '<input type="color" aria-label="Custom accent color" value="' + own.toLowerCase() + '"></label>');
    custom.querySelector("input").addEventListener("input", function (e) {
      var v = e.target.value.toUpperCase();
      custom.style.setProperty("--sw", v); custom.style.setProperty("--sw-check", L.onAccent(v));
      choose(v === "#4C8DFF" ? "" : v);
    });
    row.appendChild(custom);
    var name = el('<span class="dl-accent-name"></span>');
    row.appendChild(name);
    mark();
    var theme = pane.querySelector(".set-group");
    if (theme && theme.nextSibling) pane.insertBefore(g, theme.nextSibling); else pane.appendChild(g);
  };
  var css = document.createElement("style");
  css.textContent = [
    ".dl-accents{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
    ".dl-accent{position:relative;width:30px;height:30px;padding:0;border:0;flex:none;border-radius:50%;background:var(--sw);display:inline-grid;place-items:center;color:transparent;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(127,127,140,.28)}",
    ".dl-accent.on{color:var(--sw-check);box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--text)}",
    ".dl-accent.custom{color:var(--sw-check)}",
    ".dl-accent.custom input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}",
    ".dl-accent:focus-visible,.dl-accent.custom:focus-within{outline:2px solid var(--text);outline-offset:5px}",
    ".dl-accent-name{margin-left:4px;font-size:13px;color:var(--muted)}"
  ].join("");
  document.head.appendChild(css);
})();

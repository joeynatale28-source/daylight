/* Recall link in the event popover.
   Recall (study.joeynatale.com) is the study app that shares this login and Supabase project. Test and quiz events on the
   Hungary Creek MS calendar get a "Study with Recall" button that opens Recall, which opens the set made for that test or
   starts a new one that references this event by its uid. Study sessions that Recall added (uid ending in @recall) get an
   "Open in Recall" button. Nothing here reads or changes events: it only adds a link to the popover.

   Public hook (called from app.js):
     daylightRecallRows(ev, cal) -> popover row (HTML), or "" when the event isn't a test or a Recall session */
(function () {
  "use strict";
  var RECALL_URL = String(window.DAYLIGHT_RECALL_URL || "https://study.joeynatale.com/").replace(/\/?$/, "/");
  var TEST_RE = /\b(test|tests|quiz|quizzes|exam|exams|assessment|benchmark|sol|final|midterm|check ?point|cfa)\b/i;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var SPARK = '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7Z"/></svg>';
  var OUT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

  function kind(ev, cal) {
    var uid = String((ev && ev.uid) || "");
    if (!uid) return null;
    if (/@recall$/i.test(uid)) return "session";
    if (cal && /^Hungary Creek MS/i.test(String(cal.name || "")) && TEST_RE.test(String(ev.title || ""))) return "test";
    return null;
  }
  window.daylightRecallRows = function (ev, cal) {
    var k = kind(ev, cal);
    if (!k) return "";
    var href = RECALL_URL + "study?" + (k === "test" ? "test=" : "session=") + encodeURIComponent(ev.uid);
    var label = k === "test" ? "Study with Recall" : "Open in Recall";
    var sub = k === "test" ? "Practice questions for this test" : "The study set for this session";
    return '<div class="pop-row dl-recall-row"><span class="pop-ic">' + SPARK + '</span><span class="pop-main">' +
      '<a class="dl-recall-btn" href="' + esc(href) + '" target="_blank" rel="noopener" title="' + esc(sub) + '">' + esc(label) + OUT + "</a></span></div>";
  };

  var css = document.createElement("style");
  css.textContent = [
    ".dl-recall-row .pop-main{display:flex;align-items:center}",
    ".dl-recall-btn{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 14px;margin-left:-2px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--text);font-size:13.5px;font-weight:500;text-decoration:none;cursor:pointer;transition:background 120ms var(--ease-out),transform 120ms var(--ease-out)}",
    ".dl-recall-btn:hover{background:var(--hover)}",
    ".dl-recall-btn:active{transform:scale(0.98)}",
    ".dl-recall-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
    ".dl-recall-btn svg{color:var(--muted)}"
  ].join("");
  document.head.appendChild(css);
})();

/* ONE visibility flag for everything external / public / other-account.
   Daylight is a private, internal calendar, so this is false. Setting it to true (and redeploying) brings every hidden surface back:
     - the public landing page at "/" (otherwise "/" goes straight to sign-in / the dashboard)
     - sidebar Support heading, Support Center, Admin, Documentation, Help center, sidebar Settings row
     - sharing a single event (event Share)
     - Add to Subscriptions, iCal/ICS import
     - Settings: Active sessions, Birthday, connected accounts, Danger Zone (AI access stays visible: the MCP connection) (Sign-in methods, with Google connect/disconnect, stays visible)
   Everything is hidden, not deleted: components, routes (/dashboard/support, /dashboard/admin), data and the backend are untouched, and nothing
   is disconnected or revoked (sign-in, passkeys and the AI/MCP connection keep working). /privacy and /tos stay reachable by URL. */
window.DAYLIGHT_SHOW_PUBLIC_EXTERNAL = false;
/* Sharing a whole calendar (Manage -> Sharing with people and the public link, and the calendar menu's Sharing entry) has its own switch.
   Nothing is shared until someone is invited or the link is turned on. */
window.DAYLIGHT_SHOW_CALENDAR_SHARING = true;
window.DAYLIGHT_SHOW_PUBLIC_NAV = window.DAYLIGHT_SHOW_PUBLIC_EXTERNAL;   /* older name used by the sidebar code */
(function () {
  if (window.DAYLIGHT_SHOW_PUBLIC_EXTERNAL) return;
  var css = document.createElement("style");
  css.textContent = ".dl-ext-hidden,[data-act=\"share\"],[aria-label=\"Add to Subscriptions\"]{display:none!important}";
  (document.head || document.documentElement).appendChild(css);
  var TITLES = /^(birthday|active sessions|connected accounts|import icalendar|delete account|danger zone)/i;
  var queued = false;
  function scrub() {
    queued = false;
    var groups = document.querySelectorAll(".set-group");
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.classList.contains("dl-ext-hidden")) continue;
      var t = g.querySelector(".set-group-title");
      var txt = t ? t.textContent.trim() : "";
      if (TITLES.test(txt) || (!window.DAYLIGHT_SHOW_CALENDAR_SHARING && /^sharing$/i.test(txt) && g.closest(".dl-manage"))) g.classList.add("dl-ext-hidden");
    }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(scrub); } }
  function start() { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true }); queue(); }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();

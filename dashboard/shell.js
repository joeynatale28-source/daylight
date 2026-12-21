      /* The served page already contains the app's shell. With a saved session
         the sidebar and canvas are painted right here, before any script has
         loaded: the last real render when we have one (same account, build, day
         and window size), otherwise the sidebar structure plus the calendar
         area's loading state. Without a session the sign-in screen renders as
         before. The real render later replaces this in place. */
      /* The calendar area while it loads: skeleton bars in the shape of the month view (also used by daylight-enhancements.js). */
      window.__dlLoadingHTML = function () {
        var h = '<div class="dl-ld-head" aria-hidden="true"><span class="dl-sk" style="width:22px;height:22px;border-radius:50%"></span><span class="dl-sk" style="width:150px;height:18px"></span><span class="dl-sk" style="width:22px;height:22px;border-radius:50%"></span><span class="dl-sk" style="width:84px;height:34px;border-radius:999px;margin-left:12px"></span></div><div class="dl-ld-grid" aria-hidden="true">';
        for (var d = 0; d < 7; d++) h += '<span class="dl-ld-dow"><i class="dl-sk" style="width:28px;height:9px"></i></span>';
        for (var c = 0; c < 42; c++) {
          h += '<span><i class="dl-sk" style="width:16px;height:11px"></i>';
          if ((c * 7) % 5 < 3) h += '<i class="dl-sk" style="height:18px;width:' + (62 + (c * 13) % 30) + '%"></i>';
          if ((c * 3) % 4 === 1) h += '<i class="dl-sk" style="height:18px;width:' + (48 + (c * 11) % 36) + '%"></i>';
          h += "</span>";
        }
        return h + "</div>";
      };
      (function () {
        var boot = window.__dlBoot || {};
        if (!boot.hint) return;
        var app = document.getElementById("app");
        try {
          /* A saved first paint is the last view this account saw: only reuse it when the address is the calendar. On a tasks/support/admin
             address it would flash the wrong view for a second, so fall through to the neutral loading state instead. */
          var pathSec = (function () { try { var m = location.pathname.match(/^(.*\/dashboard\/)/); if (!m) return "calendar"; var rest = location.pathname.slice(m[1].length).replace(/\/+$/, ""); return rest === "" ? "calendar" : rest; } catch (e) { return "calendar"; } })();
          if (boot.snap && pathSec === "calendar") {
            document.getElementById("sidebar").innerHTML = boot.snap.s;
            document.getElementById("headerBand").innerHTML = boot.snap.hd;
            document.getElementById("viewWrap").innerHTML = boot.snap.v;
            if (boot.snap.rail) document.getElementById("sidebar").classList.add("rail");
            if (boot.snap.bc) document.body.className = "booting " + boot.snap.bc;
            document.documentElement.setAttribute("data-dl-snapshot", "1");
          } else {
            var mark = '<div class="logo-tile"><img class="daylight-mark daylight-mark-light" src="../assets/daylight-sunarc-light-NOBG.png" alt="" width="38" height="38"><img class="daylight-mark daylight-mark-dark" src="../assets/daylight-sunarc-dark-NOBG.png" alt="" width="38" height="38"></div>';
            document.getElementById("sidebar").innerHTML = '<div class="dl-shell-sidebar" aria-hidden="true"><div class="brand-row">' + mark +
              '<div class="rail-hide"><div class="brand-name">Daylight</div><div class="brand-sub">Personal calendar</div></div></div>' +
              '<div class="dl-shell-pill"></div><div class="dl-shell-gap"></div>' +
              '<div class="dl-shell-row is-active"><i></i><b></b></div><div class="dl-shell-row"><i></i><b></b></div><div class="dl-shell-grow"></div>' + (boot.identity ? boot.identity : "") + '</div>';
            var spin = document.createElement("div");
            spin.id = "dlWorkspaceLoading"; spin.setAttribute("role", "status"); spin.setAttribute("aria-label", "Loading calendar");
            spin.dataset.startedAt = String(performance.now());
            spin.innerHTML = window.__dlLoadingHTML();
            document.getElementById("main").appendChild(spin);
            document.body.classList.add("dl-canvas-holding");
            window.__dlShellSpinner = true;
          }
          app.hidden = false;
        } catch (e) {}
      })();
    

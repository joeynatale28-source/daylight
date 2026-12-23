      /* The served page already contains the app's shell. With a saved session
         the sidebar and canvas are painted right here, before any script has
         loaded: the last real render when we have one (same account, build, day
         and window size), otherwise the sidebar structure plus the calendar
         area's loading state. Without a session the sign-in screen renders as
         before. The real render later replaces this in place. */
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
            var mark = '<div class="logo-tile"><svg class="dl-mark" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M100 330a156 156 0 0 1 312 0z"/><rect x="64" y="362" width="384" height="38" rx="3"/></svg></div>';
            /* No spinner: the sidebar and calendar are drawn as grey shapes in the real layout, with a thin progress bar and "Updating…" on top, until the real render replaces them. */
            var miniDots = ""; for (var md = 0; md < 42; md++) miniDots += "<i></i>";
            var skRows = ""; for (var sr = 0; sr < 3; sr++) skRows += '<div class="dl-shell-row"><i></i><b style="width:' + (96 - sr * 16) + 'px"></b></div>';
            document.getElementById("sidebar").innerHTML = '<div class="dl-shell-sidebar" aria-hidden="true"><div class="brand-row"><div class="brand-switch-sk">' + mark +
              '<div class="rail-hide"><div class="brand-name">Daylight</div><div class="brand-sub">Personal calendar</div></div></div></div>' +
              '<div class="dl-shell-pill"></div>' +
              '<div class="dl-shell-row is-active"><i></i><b></b></div><div class="dl-shell-row"><i></i><b></b></div>' +
              '<div class="dl-shell-mini"><b class="dl-shell-minihead"></b><div class="dl-shell-minigrid">' + miniDots + '</div></div>' +
              '<div class="dl-shell-label"><b></b></div>' + skRows + '<div class="dl-shell-grow"></div>' + (boot.identity ? boot.identity : "") + '</div>';
            var spin = document.createElement("div");
            spin.id = "dlWorkspaceLoading"; spin.setAttribute("role", "status"); spin.setAttribute("aria-label", "Loading calendar");
            spin.dataset.startedAt = String(performance.now());
            var cells = ""; for (var ci = 0; ci < 35; ci++) { cells += '<div class="dl-shell-cell"><b></b>' + ((ci * 7 + 3) % 5 < 2 ? '<span></span>' : "") + ((ci * 11 + 1) % 7 < 2 ? '<span class="short"></span>' : "") + "</div>"; }
            spin.innerHTML = '<div class="dl-shell-progress" aria-hidden="true"><span></span></div>' +
              '<div class="dl-shell-head"><b class="dl-shell-title"></b><span class="dl-shell-updating">Updating…</span></div>' +
              '<div class="dl-shell-dows"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="dl-shell-grid">' + cells + '</div>';
            document.getElementById("main").appendChild(spin);
            document.body.classList.add("dl-canvas-holding");
            window.__dlShellSpinner = true;
          }
          app.hidden = false;
        } catch (e) {}
      })();
    

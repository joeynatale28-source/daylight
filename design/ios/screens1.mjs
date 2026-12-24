import { CAL, ic, logo, page, topRow, bottomBar, evRow, TODAY_EVENTS, fmt, fmtS, calDot, grabber, appmark, MARK_SHELF, MARK_LETTER, li } from "./lib.mjs";

const COUNTS = { personal: 2, work: 3, family: 1, projects: 1 };
const pillsRow = (top, sel = "All") => `<div class="pills" style="top:${top}px;-webkit-mask:linear-gradient(90deg,#000 calc(100% - 56px),transparent);mask:linear-gradient(90deg,#000 calc(100% - 56px),transparent)"><div class="pill ${sel === "All" ? "on" : ""}">${ic("cal", 16, 2)}All <span style="opacity:.6;font-weight:500;font-size:13px">6</span></div>${["personal", "work", "family", "projects"].map((k) => `<div class="pill ${sel === k ? "on" : ""}"><span class="d" style="background:${CAL[k].c}"></span>${CAL[k].name} <span style="opacity:.6;font-weight:500;font-size:13px">${COUNTS[k]}</span></div>`).join("")}<div class="pill">${CAL.holidays.name}</div></div><div style="position:absolute;right:10px;top:${top + 1}px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:var(--ink);z-index:3" class="glass">${ic("chevR", 16, 2.4)}</div>`;
const largeHead = (h, sub) => `<div class="large"><h1>${h}</h1><div class="sub">${sub}</div></div>`;

const DOTS = { 1: ["work"], 2: ["work", "personal"], 3: ["work"], 4: ["work", "projects"], 7: ["work", "personal"], 8: ["work"], 9: ["work", "family"], 10: ["work"], 11: ["personal"], 14: ["work", "projects"], 15: ["work"], 16: ["work", "personal"], 17: ["work"], 18: ["family"], 21: ["work", "projects"], 22: ["work", "personal"], 23: ["work", "projects", "personal", "family"], 24: ["holidays"], 25: ["holidays", "family"], 26: ["personal"], 28: ["work"], 29: ["work", "personal"], 30: ["work"] };
const GRID = [[29, 30, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11, 12], [13, 14, 15, 16, 17, 18, 19], [20, 21, 22, 23, 24, 25, 26], [27, 28, 29, 30, 31, 1, 2]];
const isOut = (r, i) => (r === 0 && i < 2) || (r === 4 && i > 4);

export function monthGrid({ top, sel = 23, rowH = 54, compact = false }) {
  const wk = ["S", "M", "T", "W", "T", "F", "S"].map((d) => `<div style="flex:1;text-align:center;font-size:12.5px;font-weight:600;color:var(--ink3);letter-spacing:.04em">${d}</div>`).join("");
  const rows = GRID.map((row, r) => `<div style="display:flex;height:${rowH}px">${row.map((d, i) => {
    const out = isOut(r, i), today = !out && d === 23, selected = !out && d === sel && !today;
    const dots = out ? [] : (DOTS[d] || []).slice(0, 4);
    return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;padding-top:${compact ? 3 : 4}px">
<div style="width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:19px;font-weight:${today ? 700 : 500};${today ? "background:var(--ink);color:var(--on-island)" : selected ? "background:var(--fill2)" : ""};${out ? "color:var(--ink3);opacity:.55" : ""}">${d}</div>
<div style="display:flex;gap:3px;margin-top:5px;height:6px">${dots.map((k) => `<span style="width:6px;height:6px;border-radius:50%;background:${CAL[k].c}"></span>`).join("")}</div></div>`;
  }).join("")}</div>`).join("");
  return `<div style="position:absolute;left:12px;right:12px;top:${top}px"><div style="display:flex;padding-bottom:6px">${wk}</div><div style="height:1px;background:var(--line);margin:0 -2px 4px"></div>${rows}</div>`;
}

const dayAgenda = (top, evs = TODAY_EVENTS, title = "Today", sub = "Wed, Dec 23") => `
<div style="position:absolute;left:0;right:0;top:${top}px">
<div class="lh" style="padding-top:0">${title} · ${sub}</div>
<div class="group flat">${evs.map((e) => evRow(e)).join("")}</div></div>`;

// 01 Welcome (Letter layout)
const gLogo = '<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
export const welcome = (th) => page(th, `
<div class="content"><div style="position:absolute;left:0;right:0;top:172px;display:flex;flex-direction:column;align-items:center">
<div style="width:104px;height:104px;border-radius:30px;background:#141414;color:#fff;display:grid;place-items:center;box-shadow:0 14px 36px rgba(0,0,0,.2),inset 0 0 0 1px rgba(255,255,255,.1)">${logo(70)}</div>
<div style="font-size:34px;font-weight:700;margin-top:26px;letter-spacing:.2px">Welcome to Daylight</div>
<div style="font-size:18px;color:var(--ink2);margin-top:8px">Your calendar, calm and clear.</div></div>
<div style="position:absolute;left:34px;right:30px;top:420px;display:flex;flex-direction:column;gap:22px">
${[["cal", "Everything in one place", "Events, tasks and reminders together, with calendars in their own colors."], ["clip", "Files, attached", "Attach files from Shelf to any event and open them right there."], ["bell", "Quiet on your terms", "Gentle alerts and one daily summary. Nothing you didn’t ask for."]].map(([i, t, d]) => `<div style="display:flex;gap:18px;align-items:flex-start"><div style="padding-top:2px;color:var(--ink)">${ic(i, 26, 1.5)}</div><div><div style="font-size:17px;font-weight:600">${t}</div><div style="font-size:15.5px;line-height:20px;color:var(--ink2);margin-top:2px">${d}</div></div></div>`).join("")}</div>
<div style="position:absolute;left:26px;right:26px;bottom:78px;display:flex;flex-direction:column;gap:10px">
<div style="height:54px;border-radius:27px;background:var(--island);color:var(--on-island);display:flex;align-items:center;justify-content:center;gap:10px;font-weight:600;font-size:17px"><span style="background:#fff;border-radius:50%;width:22px;height:22px;display:grid;place-items:center">${gLogo.replace('width="20" height="20"', 'width="14" height="14"')}</span>Continue with Google</div>
<div class="glass" style="height:54px;border-radius:27px;display:flex;align-items:center;justify-content:center;gap:10px;font-weight:600;font-size:17px">${ic("mail", 21)}Continue with Email</div></div>
<div style="position:absolute;left:0;right:0;bottom:44px;text-align:center;font-size:13px;color:var(--ink3)">By continuing you agree to the <span style="color:var(--ink2);font-weight:600">Terms</span> and <span style="color:var(--ink2);font-weight:600">Privacy Policy</span>.</div></div>`);

// 01b Email / passkey sheet
export const welcomeEmail = (th) => page(th, `
<div class="content"><div style="position:absolute;left:0;right:0;top:130px;display:flex;flex-direction:column;align-items:center"><div style="width:64px;height:64px;border-radius:18px;background:var(--ink);color:var(--on-island);display:grid;place-items:center">${logo(44)}</div></div></div>
<div class="dim"></div>
<div class="sheet" style="height:520px">${grabber()}
<div class="sheet-h"><div class="gbtn glass">${ic("x", 20)}</div><h2>Sign in</h2><span style="width:44px"></span></div>
<div style="padding:8px 20px"><div class="group" style="margin:0"><div class="li" style="min-height:58px"><div class="t"><small style="font-size:13px;color:var(--ink3)">Email</small><b style="font-weight:500">demo@example.com</b></div></div><div class="li" style="min-height:58px"><div class="t"><small style="font-size:13px;color:var(--ink3)">Password</small><b style="font-weight:500;letter-spacing:3px">••••••••••</b></div><span class="ch" style="color:var(--ink3);font-size:15px;font-weight:600">Show</span></div></div>
<div style="text-align:right;font-size:15px;font-weight:600;color:var(--ink2);padding:12px 6px 18px">Forgot password?</div>
<div style="height:56px;border-radius:28px;background:var(--island);color:var(--on-island);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:17px">Sign in</div>
<div style="display:flex;align-items:center;gap:12px;margin:20px 0;color:var(--ink3);font-size:14px"><div class="hr" style="flex:1"></div>or<div class="hr" style="flex:1"></div></div>
<div class="glass" style="height:56px;border-radius:28px;display:flex;align-items:center;justify-content:center;gap:10px;font-weight:600;font-size:17px">${ic("key", 21)}Sign in with a passkey</div>
<div style="text-align:center;font-size:13px;color:var(--ink3);margin-top:18px;line-height:18px">New accounts are created at calendar.joeynatale.com.</div></div></div>`);

// 02 Month home
export const month = (th) => page(th, `
<div class="content">
${largeHead("December <span>2026</span>", "All calendars · Updated just now")}
${pillsRow(174, "All")}
${monthGrid({ top: 226 })}
${dayAgenda(552)}
</div>
<div class="topbar">${topRow()}</div>${bottomBar()}`);

// 02b Month long-press on a day
export const monthLongPress = (th) => page(th, `
<div class="content" style="filter:blur(0)">
${largeHead("December <span>2026</span>", "All calendars · Updated just now")}
${pillsRow(174, "All")}${monthGrid({ top: 226, sel: 21 })}${dayAgenda(552, TODAY_EVENTS.slice(0, 3), "Monday", "December 21")}</div>
<div class="dim"></div>
<div style="position:absolute;z-index:77;left:${12 + 56}px;top:${226 + 32 + 54 * 3}px;width:56px;height:56px;border-radius:18px;background:var(--card);display:flex;flex-direction:column;align-items:center;padding-top:4px;box-shadow:0 10px 30px rgba(0,0,0,.25)"><div style="width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:19px;background:var(--fill2);font-weight:500">21</div><div style="display:flex;gap:3px;margin-top:5px"><i style="width:6px;height:6px;border-radius:50%;background:${CAL.work.c}"></i><i style="width:6px;height:6px;border-radius:50%;background:${CAL.projects.c}"></i></div></div>
<div class="menu" style="left:70px;top:${226 + 32 + 54 * 3 + 62}px"><div class="mi"><span>New Event</span>${ic("plus", 21)}</div><div class="mi"><span>New Task</span>${ic("task", 21)}</div><hr><div class="mi"><span>Open Day</span>${ic("cal", 21)}</div><div class="mi"><span>Show in Agenda</span>${ic("sort", 21)}</div></div>
<div class="topbar">${topRow()}</div>${bottomBar()}`);

// 03 Week
const WEEK_EV = [
  [], // Sun 20
  [{ s: 9, e: 10, t: "Standup", c: "work" }, { s: 13, e: 15, t: "Focus time", c: "projects" }],
  [{ s: 9, e: 9.5, t: "Sync", c: "work" }, { s: 11, e: 12, t: "Review", c: "work" }, { s: 18, e: 19, t: "Workout", c: "personal" }],
  [{ s: 9, e: 9.5, t: "Sync", c: "work" }, { s: 10, e: 11, t: "Planning", c: "work" }, { s: 12.5, e: 13.5, t: "Lunch", c: "personal" }, { s: 14, e: 15.5, t: "Focus", c: "projects" }, { s: 17.5, e: 18.5, t: "Workout", c: "personal" }, { s: 19, e: 20.5, t: "Dinner", c: "family" }],
  [],
  [{ s: 11, e: 12, t: "Brunch", c: "family" }],
  [{ s: 8.5, e: 10, t: "Run", c: "personal" }]
];
function timeGrid({ top, bottom = 0, cols, evs, hours = [7, 20], HH = 62, gutter = 34, nowDay = null, nowAt = 11.4, allday = [] }) {
  const lines = []; for (let h = hours[0]; h <= hours[1]; h++) lines.push(`<div style="position:absolute;left:0;right:0;top:${(h - hours[0]) * HH}px;height:1px;background:var(--line)"></div><div style="position:absolute;left:0;width:${gutter - 6}px;text-align:right;top:${(h - hours[0]) * HH - 8}px;font-size:11.5px;color:var(--ink3);font-weight:500">${cols > 2 ? (h === 12 ? "12" : ((h + 11) % 12) + 1) : (h === 12 ? "Noon" : fmt(h).replace(":00", ""))}</div>`);
  const colW = (393 - gutter - 6) / cols;
  const blocks = evs.map((day, ci) => day.map((e) => `<div class="blk" style="--c:${CAL[e.c].c};border-color:${CAL[e.c].c};left:${gutter + ci * colW + 1}px;width:${colW - 3}px;top:${(e.s - hours[0]) * HH + 1}px;height:${(e.e - e.s) * HH - 2}px;${cols > 2 ? "font-size:10px;font-weight:650;padding:3px 1px 3px 3px;line-height:12px;border-left-width:2px;white-space:normal;word-break:keep-all;overflow-wrap:normal;letter-spacing:-.03em" : ""}">${e.t}${cols <= 2 && e.loc ? `<small>${e.loc}</small>` : ""}${cols <= 2 ? `<small>${fmt(e.s)} – ${fmt(e.e)}</small>` : ""}</div>`).join("")).join("");
  const vlines = cols > 1 ? Array.from({ length: cols }, (_, i) => `<div style="position:absolute;top:0;bottom:0;left:${gutter + i * colW}px;width:1px;background:var(--line)"></div>`).join("") : "";
  const now = nowDay !== null ? `<div style="position:absolute;left:${gutter - 4}px;right:0;top:${(nowAt - hours[0]) * HH}px;height:2px;background:var(--red)"><i style="position:absolute;left:-1px;top:-4px;width:10px;height:10px;border-radius:50%;background:var(--red)"></i></div><div style="position:absolute;left:4px;top:${(nowAt - hours[0]) * HH - 10}px;font-size:11px;font-weight:700;color:var(--red);background:var(--bg);padding:0 3px;border-radius:4px">9:41</div>` : "";
  return `<div style="position:absolute;left:0;right:0;top:${top}px;height:${(hours[1] - hours[0]) * HH + 20}px">${lines.join("")}${vlines}${blocks}${now}</div>`;
}
const weekStrip = (top, sel = 3, big = false) => `<div style="position:absolute;left:0;right:0;top:${top}px;display:flex;padding:0 6px 0 34px">${["S", "M", "T", "W", "T", "F", "S"].map((d, i) => `<div style="flex:1;text-align:center"><div style="font-size:12px;font-weight:600;color:var(--ink3)">${d}</div><div style="margin:4px auto 0;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:19px;font-weight:${i === sel ? 700 : 500};${i === sel ? "background:var(--ink);color:var(--on-island)" : ""}">${20 + i}</div></div>`).join("")}</div>`;
const alldayRow = (top, cols, spans) => `<div style="position:absolute;left:0;right:0;top:${top}px;height:${spans.length * 24 + 8}px;border-bottom:1px solid var(--line);border-top:1px solid var(--line)"><div style="position:absolute;left:0;width:30px;text-align:right;font-size:10px;color:var(--ink3);top:7px;line-height:11px">all-<br>day</div>${spans.map((s, i) => `<div class="blk" style="--c:${CAL[s.c].c};border-color:${CAL[s.c].c};left:${(cols > 2 ? 34 : 52) + (s.from) * ((393 - (cols > 2 ? 40 : 58)) / cols)}px;width:${(s.to - s.from + 1) * ((393 - (cols > 2 ? 40 : 58)) / cols) - 3}px;top:${4 + i * 24}px;height:20px;padding:2px ${cols > 2 ? 3 : 6}px;font-size:${cols > 2 ? 10 : 11}px;white-space:nowrap">${s.t}</div>`).join("")}</div>`;
export const week = (th) => page(th, `
<div class="content">
${largeHead("Dec 20 – 26 <span style=\"font-size:20px\">2026</span>", "Week 52 · All calendars")}
${weekStrip(178)}
${alldayRow(244, 7, [{ t: "Winter break", c: "family", from: 0, to: 6 }, { t: "Xmas Eve", c: "holidays", from: 4, to: 4 }])}
<div style="position:absolute;left:0;right:0;top:334px;bottom:0;overflow:hidden">${timeGrid({ top: 4, cols: 7, evs: WEEK_EV, nowDay: 3, nowAt: 9.68, HH: 60 }).replace("</div></div><div", "</div></div><div")}</div>
</div>
<div class="topbar">${topRow()}</div>${bottomBar()}`);

// 04 Day
const DAY_EV = [[
  { s: 9, e: 9.5, t: "Morning check-in", c: "work", loc: "Video call" },
  { s: 10, e: 11, t: "Team planning", c: "work", loc: "Meeting room 2" },
  { s: 12.5, e: 13.5, t: "Lunch", c: "personal" },
  { s: 14, e: 15.5, t: "Focus time", c: "projects" },
  { s: 17.5, e: 18.5, t: "Workout", c: "personal", loc: "Gym" },
  { s: 19, e: 20.5, t: "Family dinner", c: "family", loc: "Home" }
]];
export const day = (th) => page(th, `
<div class="content">
${largeHead("Wednesday", "December 23, 2026 · 6 events")}
${weekStrip(178, 3)}
${alldayRow(244, 1, [{ t: "Winter break", c: "family", from: 0, to: 0 }])}
<div style="position:absolute;left:0;right:0;top:312px;bottom:0;overflow:hidden">
${timeGrid({ top: 0, cols: 1, evs: DAY_EV, nowDay: 0, nowAt: 9.68, HH: 78, gutter: 56, hours: [8, 21] })}
${[[9.5, 10, "Free · 30m"], [11, 12.5, "Free · 1h 30m"], [15.5, 17.5, "Free · 2h"]].map(([a, b, l]) => `<div style="position:absolute;left:62px;right:12px;top:${(a - 8) * 78 + 4}px;height:${(b - a) * 78 - 8}px;border:1.5px dashed var(--line);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:600;color:var(--ink3);${b - a >= 1 ? "" : ""}">${(b - a) * 78 < 50 ? "" : l}</div>`).join("")}
</div></div>
<div class="topbar">${topRow()}</div>${bottomBar()}`);

// 05 Agenda (flat rows, small grey section labels like Letter's inbox)
const AG = [
  ["Today", "Wed, Dec 23", TODAY_EVENTS.slice(0, 4)],
  ["Tomorrow", "Thu, Dec 24", [{ allDay: true, title: "Christmas Eve", cal: "holidays", loc: "" }, { s: 16, e: 17, title: "Gift wrapping", cal: "family", loc: "Home" }]],
  ["Friday", "Dec 25", [{ allDay: true, title: "Christmas Day", cal: "holidays", loc: "" }, { s: 11, e: 13, title: "Brunch", cal: "family", loc: "Home" }]],
  ["Saturday", "Dec 26", [{ s: 8.5, e: 10, title: "Morning run", cal: "personal", loc: "Riverside loop" }]]
];
const agendaBody = (opts = {}) => AG.map(([a, b, evs], gi) => `<div class="lh" style="${gi ? "" : "padding-top:0"}">${a} · ${b}</div><div class="group flat">${evs.map((e, i) => (opts.rowFn ? opts.rowFn(e, gi, i) : evRow(e))).join("")}</div>`).join("");
const agTop = (extra = "") => `<div class="large"><h1>Agenda</h1><div class="sub">Next 3 weeks · 11 events</div></div>${extra}`;
const agBar = `<div class="topbar">${topRow(undefined, { pill: "Select" })}</div>`;
export const agenda = (th) => page(th, `
<div class="content">${agTop()}<div style="position:absolute;left:0;right:0;top:182px">${agendaBody()}</div></div>${agBar}${bottomBar()}`);

const circBtn = (bg, icn, label) => `<div style="width:62px;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12px;color:var(--ink2)"><div style="width:48px;height:48px;border-radius:50%;background:${bg};color:#fff;display:grid;place-items:center">${ic(icn, 22)}</div>${label}</div>`;
export const agendaSwipe = (th) => page(th, `
<div class="content">${agTop()}<div style="position:absolute;left:0;right:0;top:182px">${agendaBody({
  rowFn: (e, gi, i) => gi === 0 && i === 1 ? `<div style="position:relative;height:75px;overflow:hidden"><div style="position:absolute;right:6px;top:0;bottom:0;display:flex;align-items:center;gap:2px;padding-top:2px">${circBtn("#8B8984", "move", "Move")}${circBtn("#5E7CE2", "copy", "Duplicate")}${circBtn("#E5483F", "trash", "Delete")}</div><div style="position:absolute;left:-196px;top:0;bottom:0;width:393px;background:var(--bg)">${evRow(e)}</div></div>` : evRow(e)
})}</div></div>${agBar}${bottomBar()}`);

export const agendaContext = (th) => page(th, `
<div class="content">${agTop()}<div style="position:absolute;left:0;right:0;top:182px">${agendaBody()}</div></div>
<div class="dim" style="backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)"></div>
<div style="position:absolute;z-index:77;left:16px;right:16px;top:132px;background:var(--card);border-radius:26px;padding:18px 20px;box-shadow:0 14px 40px rgba(0,0,0,.28)"><div style="display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink2)">${calDot("work")}Work · Wed, Dec 23</div><div style="font-size:24px;font-weight:700;margin-top:6px;line-height:29px">Team planning</div><div style="font-size:16px;color:var(--ink2);margin-top:6px;line-height:22px">10 AM – 11 AM · Meeting room 2<br>Review the plan for next week and agree on priorities.</div></div>
<div class="menu" style="left:16px;top:300px;width:262px"><div class="mi"><span>Edit</span>${ic("pencil", 22, 1.6)}</div><div class="mi"><span>Duplicate</span>${ic("copy", 22, 1.6)}</div><div class="mi"><span>Share</span>${ic("share", 22, 1.6)}</div><hr><div class="mi"><span>Move to Calendar…</span>${ic("folder", 22, 1.6)}</div><div class="mi"><span>Add to Tasks</span>${ic("task", 22, 1.6)}</div><hr><div class="mi red"><span>Delete</span>${ic("trash", 22, 1.6)}</div></div>`);

export const LIST = [
  ["01", "welcome", welcome], ["01b", "sign-in-email-passkey", welcomeEmail],
  ["02", "month-home", month], ["02b", "month-day-long-press", monthLongPress],
  ["03", "week", week], ["04", "day", day],
  ["05", "agenda", agenda], ["05b", "agenda-swipe-actions", agendaSwipe], ["05c", "agenda-context-menu", agendaContext]
];

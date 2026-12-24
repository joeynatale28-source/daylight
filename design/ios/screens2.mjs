import { CAL, ic, logo, page, topRow, bottomBar, evRow, TODAY_EVENTS, fmt, fmtS, grabber, appmark, MARK_SHELF, li, sw, calDot, iconTile } from "./lib.mjs";
import { monthGrid } from "./screens1.mjs";

const backdropMonth = `<div class="content"><div class="large"><h1>December <span>2026</span></h1></div>${monthGrid({ top: 226 })}</div>`;
const xBtn = `<div class="gbtn glass">${ic("x", 20)}</div>`;
const inkCircle = (i = "check") => `<div style="width:44px;height:44px;border-radius:50%;background:var(--island);color:var(--on-island);display:grid;place-items:center">${ic(i, 22, 2.6)}</div>`;
const sheetHead = (left, title, right) => `<div class="sheet-h" style="position:relative">${left}<h2>${title}</h2>${right}</div>`;
const pillV = (t, on) => `<span style="height:36px;padding:0 13px;border-radius:12px;display:inline-grid;place-items:center;font-size:16.5px;font-weight:500;background:${on ? "var(--fill2)" : "var(--fill)"}">${t}</span>`;
const mapThumb = () => `<svg width="100%" height="84" viewBox="0 32 361 84" preserveAspectRatio="xMidYMid slice" style="display:block"><rect width="361" height="148" fill="var(--fill)"/><rect x="0" y="0" width="361" height="148" fill="var(--card2)"/>
<path d="M-10 118 C80 100 120 140 230 108 S340 70 380 86" stroke="color-mix(in srgb,#4C8DFF 38%,var(--card2))" stroke-width="16" fill="none"/>
<rect x="212" y="12" width="96" height="52" rx="12" fill="color-mix(in srgb,#4FAE5B 30%,var(--card2))"/>
<g stroke="var(--card)" stroke-width="7" fill="none" stroke-linecap="round"><path d="M0 40h361M0 84h361M70 0v148M150 0v148M262 0v148"/></g><g stroke="var(--card)" stroke-width="3.5" opacity=".8"><path d="M-10 20l380 60M110 0l60 148"/></g>
<g transform="translate(150,48)"><ellipse cx="0" cy="40" rx="11" ry="4" fill="rgba(0,0,0,.18)"/><path d="M0 38C-16 20-18 14-18 6a18 18 0 0 1 36 0c0 8-2 14-18 32z" fill="${CAL.work.c}"/><circle cy="6" r="6.5" fill="#fff"/></g></svg>`;
const shelfTile = (kind, name, size) => {
  const art = kind === "pdf" ? `<div style="position:absolute;inset:0;display:grid;place-items:center;background:var(--card2);color:var(--ink2)">${ic("doc", 30, 1.5)}<span style="position:absolute;bottom:8px;left:8px;font-size:10px;font-weight:700;letter-spacing:.06em;color:var(--ink3)">PDF</span></div>` :
    kind === "img" ? `<div style="position:absolute;inset:0;background:linear-gradient(150deg,#b9c6d2,#e7d8c5 60%,#c4cfc0)"></div><div style="position:absolute;left:12%;right:12%;bottom:0;height:46%;background:rgba(255,255,255,.55);border-radius:10px 10px 0 0"></div>` :
      `<div style="position:absolute;inset:0;display:grid;place-items:center;background:var(--card2);color:var(--ink2)">${ic("doc", 30, 1.5)}<span style="position:absolute;bottom:8px;left:8px;font-size:10px;font-weight:700;letter-spacing:.06em;color:var(--ink3)">XLS</span></div>`;
  return `<div style="width:104px"><div style="position:relative;width:104px;height:84px;border-radius:14px;overflow:hidden">${art}</div><div style="font-size:13px;font-weight:600;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${name}</div><div style="font-size:12px;color:var(--ink3)">${size}</div></div>`;
};

const keyboard = (key = "search") => {
  const row = (s, extra = "") => `<div class="r">${[...s].map((c) => `<div class="k">${c}</div>`).join("")}${extra}</div>`;
  return `<div class="kb">${row("qwertyuiop")}<div class="r" style="padding:0 18px">${[..."asdfghjkl"].map((c) => `<div class="k">${c}</div>`).join("")}</div>
<div class="r"><div class="k m" style="min-width:46px">${ic("arrowR", 18)}</div>${[..."zxcvbnm"].map((c) => `<div class="k">${c}</div>`).join("")}<div class="k m" style="min-width:46px">${ic("x", 18)}</div></div>
<div class="r"><div class="k m" style="min-width:46px">123</div><div class="k" style="flex:1;max-width:210px;font-size:15px">space</div><div class="k m" style="min-width:90px;background:var(--ink);color:var(--on-island)">${key}</div></div></div>`;
};

const datePick = () => `<div style="padding:4px 14px 12px;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;align-items:center;padding:10px 4px 8px;font-weight:600">December 2026<span style="display:flex;gap:22px;color:var(--ink2)">${ic("chevL", 18, 2.4)}${ic("chevR", 18, 2.4)}</span></div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);row-gap:2px;text-align:center;font-size:12px;font-weight:600;color:var(--ink3)">${["S", "M", "T", "W", "T", "F", "S"].map((d) => `<div style="padding:4px">${d}</div>`).join("")}</div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);row-gap:2px;text-align:center;font-size:17px">${["", "", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31].map((d) => d === "" ? "<i></i>" : `<div style="height:40px;display:grid;place-items:center"><span style="width:38px;height:38px;border-radius:50%;display:grid;place-items:center;${d === 23 ? "background:var(--ink);color:var(--on-island);font-weight:700" : ""}">${d}</span></div>`).join("")}</div></div>`;

// ---------- 06 Event detail (reader-style, like Letter's conversation) ----------
export const eventDetail = (th) => page(th, `
<div class="content"><div style="position:absolute;left:0;right:0;top:112px;padding-bottom:140px">
<div style="padding:8px 24px 0"><div class="chip" style="gap:8px">${calDot("work")}Work</div>
<div style="font-size:30px;line-height:36px;font-weight:700;margin-top:14px;letter-spacing:.2px">Team planning</div>
<div style="margin-top:10px;font-size:17px;line-height:24px;color:var(--ink2)">Wednesday, December 23<br><span style="color:var(--ink)">10 AM – 11 AM</span> · 1 hour</div></div>
<div class="group" style="margin-top:18px"><div style="padding:0">${mapThumb()}</div>
<div class="li" style="min-height:56px"><div class="t"><b>Meeting room 2</b><small>Second floor · sample address</small></div><span class="ch">${ic("chevR", 16, 2.2)}</span></div></div>
<div class="sec" style="margin-top:16px">Notes</div><div class="group"><div style="padding:14px 16px;font-size:16.5px;line-height:23px;color:var(--ink)">Review the plan for next week and agree on priorities. Sample notes for this mockup.</div></div>
<div class="group" style="margin-top:14px">
<div class="li">${iconTile("bell")}<div class="t"><b style="font-weight:500">Alert</b></div><div class="v">10 minutes before</div></div>
<div class="li">${iconTile("repeat")}<div class="t"><b style="font-weight:500">Repeat</b></div><div class="v">Every Wednesday</div></div>
<div class="li">${iconTile("cal")}<div class="t"><b style="font-weight:500">Calendar</b></div><div class="v">${calDot("work")}Work</div></div></div>
<div class="sec">Attendees</div><div class="group">${["Guest One", "Guest Two", "Guest Three"].map((n, i) => `<div class="li"><div class="avatar sm">G${i + 1}</div><div class="t"><b style="font-weight:500">${n}</b></div><div class="v" style="font-size:14px">${["Organizer", "Accepted", "Pending"][i]}</div></div>`).join("")}</div>
<div class="sec" style="display:flex;justify-content:space-between;align-items:center">Attachments from Shelf<span style="display:flex;align-items:center;gap:6px;text-transform:none;letter-spacing:0">${appmark(MARK_SHELF, 15)}Shelf</span></div>
<div style="display:flex;gap:12px;padding:0 20px">${shelfTile("pdf", "Agenda.pdf", "184 KB")}${shelfTile("img", "Floor plan.png", "1.2 MB")}${shelfTile("xls", "Budget.xlsx", "86 KB")}</div>
</div></div>
<div class="topbar scrolled"><div class="row"><div class="gbtn glass">${ic("chevL", 22, 2.2)}</div><div style="display:flex;gap:10px"><div class="gbtn glass">${ic("share", 21)}</div><div class="gbtn glass">${ic("dots", 22)}</div></div></div><div class="inline-title">Event</div></div>
<div class="bottom" style="height:104px"><div class="glass" style="position:absolute;left:14px;right:72px;bottom:30px;height:50px;border-radius:25px;display:flex;align-items:center;justify-content:center;gap:9px;font-weight:600;font-size:17px">${ic("pencil", 20)}Edit event</div><div class="fab" style="color:var(--red)">${ic("trash", 22)}</div></div>`);

// ---------- 07 New event (flat compose, like Letter's New Message) ----------
const fr = (label, val, o = {}) => `<div style="display:flex;align-items:center;min-height:${o.h || 50}px;padding:0 20px;border-bottom:1px solid var(--line);gap:10px"><span style="font-size:16.5px;color:var(--ink3);min-width:${o.lw || 78}px">${label}</span><span style="flex:1;font-size:17px;display:flex;align-items:center;gap:8px;${o.dim ? "color:var(--ink3)" : ""}">${val}</span>${o.r || ""}</div>`;
const composeRows = (expand) => `
<div style="padding:12px 20px 12px;border-bottom:1px solid var(--line);font-size:26px;font-weight:700;letter-spacing:.1px">Planning session<i style="display:inline-block;width:2px;height:28px;background:var(--ink);vertical-align:-5px;margin-left:2px"></i></div>
${fr("Calendar", `${calDot("work")}Work`, { r: `<span style="color:var(--ink3)">${ic("chevUD", 15, 2)}</span>` })}
${fr("Where", "Add location", { dim: true, r: `<span style="color:var(--ink3)">${ic("pin", 19)}</span>` })}
${fr("All-day", "", { r: sw(false) })}
${fr("Starts", `${pillV("Wed, Dec 23", expand)}${pillV("3:00 PM")}`)}
${expand ? datePick() : ""}
${fr("Ends", `${pillV("Wed, Dec 23")}${pillV("4:00 PM")}`)}
${fr("Repeat", "Never", { r: `<span style="color:var(--ink3)">${ic("chevUD", 15, 2)}</span>` })}
${fr("Alert", "10 minutes before", { r: `<span style="color:var(--ink3)">${ic("chevUD", 15, 2)}</span>` })}
${fr("Shelf", `<span style="display:flex;align-items:center;gap:8px">${appmark(MARK_SHELF, 20)}Add files</span>`, { r: `<span style="color:var(--ink3)">${ic("plus", 19, 2)}</span>` })}
<div style="padding:14px 20px;font-size:17px;color:var(--ink3);min-height:120px">Notes</div>`;
const composeSheet = (expand, kbd) => `${backdropMonth}<div class="dim"></div>
<div style="position:absolute;z-index:75;left:0;right:0;top:58px;bottom:0;border-radius:40px 40px 0 0;background:var(--card);border:1px solid var(--glassb);overflow:hidden">
<div style="position:absolute;left:0;right:0;top:0;bottom:0;padding-top:66px;overflow:hidden">${composeRows(expand)}</div>
<div style="position:absolute;left:0;right:0;top:0;height:66px;background:linear-gradient(var(--card) 70%,transparent)"></div>
<div class="row" style="position:absolute;left:16px;right:16px;top:12px;display:flex;justify-content:space-between;align-items:center;height:44px">${xBtn}<div style="position:absolute;left:0;right:0;text-align:center;font-weight:600;font-size:17px;pointer-events:none">New Event</div>${inkCircle("check")}</div></div>
${kbd ? `<div class="glass" style="position:absolute;z-index:88;left:14px;right:14px;bottom:308px;height:50px;border-radius:25px;display:flex;justify-content:space-around;align-items:center">${["bell", "repeat", "pin"].map((i) => ic(i, 22)).join("")}${appmark(MARK_SHELF, 22)}${ic("dots", 22)}${ic("down", 22)}</div>${keyboard("return")}` : ""}`;
export const newEvent = (th) => page(th, composeSheet(false, true));
export const newEventPicker = (th) => page(th, composeSheet(true, false));
export const shelfPicker = (th) => page(th, `${composeSheet(false, false)}<div class="dim" style="z-index:76"></div>
<div class="sheet" style="z-index:80;top:96px">${grabber()}
${sheetHead(xBtn, `<span style="display:inline-flex;gap:8px;align-items:center">${appmark(MARK_SHELF, 20)}Shelf</span>`, inkCircle("check"))}
<div style="padding:4px 16px 0"><div class="glass" style="height:44px;border-radius:22px;display:flex;align-items:center;gap:8px;padding:0 14px;color:var(--ink3);font-size:16.5px">${ic("search", 19)}Search files</div>
<div class="seg" style="margin-top:12px"><span class="on">Recent</span><span>Files</span><span>Photos</span></div></div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:14px 16px">${shelfThumbGrid.map(([k, n], i) => `<div style="position:relative"><div style="position:relative;height:104px;border-radius:16px;overflow:hidden">${k === "img" ? `<div style="position:absolute;inset:0;background:linear-gradient(${140 + i * 20}deg,#b9c6d2,#e7d8c5 60%,#c4cfc0)"></div><div style="position:absolute;left:14%;right:14%;bottom:0;height:42%;background:rgba(255,255,255,.5);border-radius:10px 10px 0 0"></div>` : `<div style="position:absolute;inset:0;display:grid;place-items:center;background:var(--sheetcard);color:var(--ink2)">${ic("doc", 32, 1.5)}</div>`}</div>
${i === 0 || i === 1 ? `<div class="cchk" style="position:absolute;right:7px;top:7px;background:var(--ink);color:var(--on-island);width:24px;height:24px;border:2px solid var(--sheet)">${ic("check", 14, 3)}</div>` : ""}
<div style="font-size:12.5px;font-weight:600;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${n}</div></div>`).join("")}</div></div>`);
const shelfThumbGrid = [["img", "Floor plan.png"], ["pdf", "Agenda.pdf"], ["xls", "Budget.xlsx"], ["img", "Sketch.png"], ["pdf", "Notes.pdf"], ["img", "Moodboard.png"], ["pdf", "Invoice.pdf"], ["img", "Photo 12.jpg"], ["xls", "Plan.xlsx"]];

// ---------- 08 Search (Letter pattern: filters on top, field above keyboard) ----------
const filterRow = (top, act) => `<div class="pills" style="top:${top}px"><div class="pill ${act === "cal" ? "on" : ""}" style="background:${act === "cal" ? "" : "transparent;border:1px solid var(--line2, var(--line))"}">${ic("cal", 16, 1.8)}${act === "cal" ? "Work" : "All calendars"} ${ic("chevD", 13, 2.6)}</div><div class="pill" style="background:transparent;border:1px solid var(--line)">${ic("clock", 16, 1.8)}Any time ${ic("chevD", 13, 2.6)}</div><div class="pill" style="background:transparent;border:1px solid var(--line)">${ic("clip", 16, 1.8)}Files</div></div>`;
const searchBar = (q, kbd) => `<div class="bottom" style="${kbd ? "bottom:300px;height:80px" : ""}"><div class="search glass on" style="${kbd ? "bottom:10px;" : ""}">${ic("search", 21)}<span>${q || '<i style="display:inline-block;width:2px;height:22px;background:var(--ink);vertical-align:-5px"></i><span style="color:var(--ink3)">Search events</span>'}</span></div><div class="fab" style="${kbd ? "bottom:10px;" : ""}">${ic("x", 22, 2)}</div></div>`;
export const searchActive = (th) => page(th, `
<div class="content">${filterRow(66, "")}
<div style="position:absolute;left:0;right:0;top:124px"><div class="lh" style="display:flex;justify-content:space-between;padding-top:4px">Recent<span>Clear</span></div>
<div class="group" style="margin:0 16px">${["planning", "lunch", "Family dinner"].map((t) => `<div class="li" style="min-height:52px"><span style="color:var(--ink3)">${ic("clock", 19)}</span><div class="t"><b style="font-weight:500">${t}</b></div><span style="color:var(--ink3)">${ic("arrowR", 17, 2)}</span></div>`).join("")}</div>
<div class="lh">Try</div><div style="display:flex;gap:8px;padding:0 20px;flex-wrap:wrap"><span class="chip">${ic("cal", 16)}Today</span><span class="chip">${ic("cal", 16)}This week</span><span class="chip">${ic("pin", 16)}With a location</span><span class="chip">${ic("clip", 16)}With files</span></div></div></div>
${searchBar("", true)}${keyboard()}`);
const hl = (a, b, c) => `${a}<mark style="background:color-mix(in srgb,#E0A23A 45%,transparent);color:inherit;border-radius:4px">${b}</mark>${c}`;
export const searchResults = (th) => page(th, `
<div class="content">${filterRow(66, "cal")}
<div style="position:absolute;left:0;right:0;top:118px"><div class="lh" style="padding-top:6px">3 results · Today</div>
<div class="group flat">${evRow({ s: 10, e: 11, title: hl("Team ", "plan", "ning"), cal: "work", loc: "Meeting room 2" })}</div>
<div class="lh">Wed, Dec 30</div><div class="group flat">${evRow({ s: 9, e: 10, title: hl("Weekly ", "plan", ""), cal: "work", loc: "Video call" })}</div>
<div class="lh">Past · Dec 9</div><div class="group flat">${evRow({ s: 15, e: 16, title: hl("Quarter ", "plan", " review"), cal: "work", loc: "" })}</div></div></div>
${searchBar("plan", false)}`);
export const searchEmpty = (th) => page(th, `
<div class="content">${filterRow(66, "")}
<div style="position:absolute;left:40px;right:40px;top:290px;text-align:center;color:var(--ink3)"><div style="display:grid;place-items:center;width:84px;height:84px;margin:0 auto 20px;border-radius:50%;background:var(--fill)">${ic("search", 36, 1.6)}</div><div style="font-size:21px;font-weight:700;color:var(--ink)">No results for “zzz”</div><div style="font-size:16px;line-height:22px;margin-top:8px">Check the spelling or try a different calendar or time range.</div><div class="chip" style="margin-top:22px">Clear filters</div></div></div>
${searchBar("zzz", false)}`);

// ---------- 09 Calendars sheet (Letter's Mailboxes sheet) ----------
const calRow = (k, n, on = true) => `<div class="li" style="min-height:50px">${calDot(k).replace("10px", "12px")}<div class="t"><b style="font-weight:500;${on ? "" : "color:var(--ink3)"}">${CAL[k].name}</b></div><div class="v" style="font-size:16px">${n}</div><span style="width:22px;color:var(--ink)">${on ? ic("check", 20, 2.6) : ""}</span></div>`;
const calSheet = (extra = "") => `<div class="content"><div class="large"><h1>December <span>2026</span></h1></div>${monthGrid({ top: 226 })}</div><div class="dim" style="background:rgba(0,0,0,.12)"></div>
<div class="sheet" style="top:330px">${grabber()}
${sheetHead(`<span style="width:44px"></span>`, "Calendars", xBtn)}
<div style="overflow:hidden;height:470px"><div class="group" style="margin-top:2px">
<div class="li" style="min-height:50px">${iconTile("cal")}<div class="t"><b style="font-weight:500">All Calendars</b></div><div class="v" style="font-size:16px">6 today</div><span style="width:22px;color:var(--ink)">${ic("check", 20, 2.6)}</span></div>${calRow("personal", 12)}${calRow("work", 38)}${calRow("family", 9)}${calRow("projects", 6, false)}${calRow("holidays", 10)}</div>
<div class="group" style="margin-top:14px"><div class="li" style="min-height:50px">${iconTile("cal")}<div class="t"><b style="font-weight:500">Calendar</b></div><span style="width:22px;color:var(--ink)">${ic("check", 20, 2.6)}</span></div><div class="li" style="min-height:50px">${iconTile("task")}<div class="t"><b style="font-weight:500">Tasks</b></div><div class="v" style="font-size:16px">5</div></div></div>
<div class="group" style="margin-top:14px"><div class="li" style="min-height:50px">${iconTile("plus")}<div class="t"><b style="font-weight:500">New Calendar</b></div></div></div></div>${extra}</div>`;
export const calendarsSheet = (th) => page(th, calSheet());
export const calendarsLongPress = (th) => page(th, calSheet(`<div class="menu" style="left:150px;top:196px;width:240px"><div class="mi"><span>Show Only This</span>${ic("check", 22, 1.6)}</div><div class="mi"><span>Edit Calendar</span>${ic("pencil", 22, 1.6)}</div><div class="mi"><span>Change Color</span>${ic("dots", 22, 1.6)}</div><hr><div class="mi"><span>Hide Calendar</span>${ic("x", 22, 1.6)}</div></div>`));

// ---------- 10 Tasks ----------
const TASKS = {
  Today: [["Send the weekly update", "5:00 PM", "work", false], ["Book dentist appointment", "Anytime", "personal", false], ["Wrap the gifts", "6:30 PM", "family", false]],
  Upcoming: [["Plan next week", "Mon, Dec 28", "work", false], ["Renew passport photo", "Wed, Dec 30", "personal", false], ["Order party supplies", "Thu, Dec 31", "family", false]],
  Completed: [["Pay the electricity bill", "Done · Yesterday", "personal", true], ["Back up the laptop", "Done · Dec 20", "projects", true]]
};
const taskRow = (t) => `<div class="li" style="min-height:62px"><div class="cchk ${t[3] ? "" : "off"}" style="background:${t[3] ? "var(--ink)" : "transparent"};border-color:${t[3] ? "transparent" : "var(--ink3)"};color:var(--on-island);width:26px;height:26px">${t[3] ? ic("check", 15, 3) : ""}</div><div class="t"><b style="font-weight:500;${t[3] ? "color:var(--ink3);text-decoration:line-through" : ""}">${t[0]}</b><small style="display:flex;align-items:center;gap:6px;font-size:13.5px;color:var(--ink3)">${calDot(t[2])}${t[1]}</small></div></div>`;
const tasksBody = (rowFn) => Object.entries(TASKS).map(([g, rows], gi) => `<div class="lh" style="${gi ? "" : "padding-top:0"}">${g} · ${rows.length}</div><div class="group flat">${rows.map((t, i) => (rowFn ? rowFn(t, gi, i) : taskRow(t))).join("")}</div>`).join("");
const taskPills = `<div class="pills" style="top:174px"><div class="pill on">${ic("task", 16, 2)}All <span style="opacity:.6;font-weight:500;font-size:13px">5</span></div><div class="pill">Today <span style="opacity:.6;font-weight:500;font-size:13px">3</span></div><div class="pill">Scheduled <span style="opacity:.6;font-weight:500;font-size:13px">3</span></div><div class="pill">Done</div></div>`;
const taskHead = `<div class="large"><h1>Tasks</h1><div class="sub">5 open · 2 completed</div></div>${taskPills}`;
const taskBar = `<div class="topbar">${topRow(undefined, { left: "chevL", pill: "Select" })}</div>${bottomBar({ ph: "Search tasks" })}`;
export const tasks = (th) => page(th, `<div class="content">${taskHead}<div style="position:absolute;left:0;right:0;top:230px">${tasksBody()}</div></div>${taskBar}`);
export const tasksSwipe = (th) => page(th, `<div class="content">${taskHead}<div style="position:absolute;left:0;right:0;top:230px">${tasksBody((t, gi, i) => gi === 0 && i === 1 ? `<div style="position:relative;height:62px;overflow:hidden"><div style="position:absolute;right:6px;top:0;bottom:0;display:flex;align-items:center;gap:2px">${["#4FAE5B,check,Done", "#E0A23A,flag,Flag", "#E5483F,trash,Delete"].map((x) => { const [c, i2, l] = x.split(","); return `<div style="width:62px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11.5px;color:var(--ink2)"><div style="width:42px;height:42px;border-radius:50%;background:${c};color:#fff;display:grid;place-items:center">${ic(i2, 20)}</div>${l}</div>`; }).join("")}</div><div style="position:absolute;left:-190px;top:0;bottom:0;width:393px;background:var(--bg)">${taskRow(t)}</div></div>` : taskRow(t))}</div></div>${taskBar}`);
const composeShell = (title, rows, over = "") => `<div class="content"><div class="large"><h1>Tasks</h1></div></div><div class="dim"></div>
<div style="position:absolute;z-index:75;left:0;right:0;top:58px;bottom:0;border-radius:40px 40px 0 0;background:var(--card);border:1px solid var(--glassb);overflow:hidden"><div style="position:absolute;left:0;right:0;top:0;bottom:0;padding-top:66px">${rows}</div>
<div class="row" style="position:absolute;left:16px;right:16px;top:12px;display:flex;justify-content:space-between;align-items:center;height:44px">${xBtn}<div style="position:absolute;left:0;right:0;text-align:center;font-weight:600;font-size:17px;pointer-events:none">${title}</div>${inkCircle("check")}</div></div>${over}`;
export const taskNew = (th) => page(th, composeShell("New Task", `<div style="padding:12px 20px;border-bottom:1px solid var(--line);font-size:26px;font-weight:700">Pick up the order<i style="display:inline-block;width:2px;height:28px;background:var(--ink);vertical-align:-5px;margin-left:2px"></i></div>
<div style="padding:14px 20px;font-size:17px;color:var(--ink3);min-height:84px;border-bottom:1px solid var(--line)">Notes</div>
${fr("Due", "Tomorrow, Dec 24", { r: sw(true) })}${fr("Time", `${pillV("5:00 PM")}`)}${fr("List", `${calDot("personal")}Personal`, { r: `<span style="color:var(--ink3)">${ic("chevUD", 15, 2)}</span>` })}${fr("Repeat", "Never", { r: `<span style="color:var(--ink3)">${ic("chevUD", 15, 2)}</span>` })}${fr("Flagged", "", { r: sw(false) })}`));
export const taskDetail = (th) => page(th, `<div class="content">${taskHead}<div style="position:absolute;left:0;right:0;top:230px">${tasksBody()}</div></div><div class="dim"></div>
<div class="sheet" style="top:340px">${grabber()}${sheetHead(`<span style="width:44px"></span>`, "Task", xBtn)}
<div style="padding:4px 20px 0"><div style="display:flex;gap:14px;align-items:flex-start"><div class="cchk off" style="border-color:var(--ink3);width:30px;height:30px;margin-top:3px"></div><div><div style="font-size:24px;font-weight:700;line-height:29px">Book dentist appointment</div><div style="color:var(--ink2);margin-top:6px;font-size:16px">Call the office for a check-up slot. Sample notes.</div></div></div></div>
<div class="group" style="margin-top:20px"><div class="li">${iconTile("cal")}<div class="t"><b style="font-weight:500">Due</b></div><div class="v">Today, anytime</div></div><div class="li">${iconTile("bell")}<div class="t"><b style="font-weight:500">Reminder</b></div><div class="v">None</div></div><div class="li">${iconTile("repeat")}<div class="t"><b style="font-weight:500">Repeat</b></div><div class="v">Never</div></div><div class="li"><div class="tile">${calDot("personal")}</div><div class="t"><b style="font-weight:500">List</b></div><div class="v">Personal</div></div></div>
<div class="group" style="margin-top:14px"><div class="li" style="justify-content:center"><b style="color:var(--red);font-weight:600;text-align:center">Delete Task</b></div></div></div>`);
export const tasksLongPress = (th) => page(th, `<div class="content">${taskHead}<div style="position:absolute;left:0;right:0;top:230px">${tasksBody()}</div></div><div class="dim" style="backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)"></div>
<div style="position:absolute;z-index:77;left:16px;right:16px;top:150px;background:var(--card);border-radius:26px;padding:18px 20px;box-shadow:0 14px 40px rgba(0,0,0,.28)"><div style="display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink2)">${calDot("personal")}Personal · Today</div><div style="font-size:24px;font-weight:700;margin-top:6px;line-height:29px">Book dentist appointment</div><div style="font-size:16px;color:var(--ink2);margin-top:6px">Call the office for a check-up slot.</div></div>
<div class="menu" style="left:16px;top:300px;width:250px"><div class="mi"><span>Complete</span>${ic("check", 22, 1.6)}</div><div class="mi"><span>Edit</span>${ic("pencil", 22, 1.6)}</div><div class="mi"><span>Flag</span>${ic("flag", 22, 1.6)}</div><div class="mi"><span>Move to List…</span>${ic("folder", 22, 1.6)}</div><hr><div class="mi red"><span>Delete</span>${ic("trash", 22, 1.6)}</div></div>`);

// ---------- 11 Select / bulk (Letter's inbox-select) ----------
export const select = (th) => {
  const sel = (e, gi, i) => evRow(e, { select: true, sel: gi === 0 && i < 3, tag: false });
  const A = [["Today", "Wed, Dec 23", TODAY_EVENTS.slice(0, 4)], ["Tomorrow", "Thu, Dec 24", [{ allDay: true, title: "Christmas Eve", cal: "holidays", loc: "" }, { s: 16, e: 17, title: "Gift wrapping", cal: "family", loc: "Home" }]]];
  return page(th, `<div class="content"><div style="position:absolute;left:0;right:0;top:124px"><div class="glass" style="margin:0 14px 4px;height:44px;border-radius:22px;display:flex;align-items:center;gap:8px;padding:0 14px;color:var(--ink3);background:var(--fill);box-shadow:none;border-color:transparent">${ic("search", 19)}Search events</div>
${A.map(([a, b, evs], gi) => `<div class="lh">${a} · ${b}</div><div class="group flat">${evs.map((e, i) => sel(e, gi, i)).join("")}</div>`).join("")}</div></div>
<div class="topbar"><div class="row"><div class="gpill glass" style="font-weight:500">Select All</div><div style="position:absolute;left:0;right:0;text-align:center;font-weight:600;font-size:17px;pointer-events:none">3 Selected</div>${inkCircle("check")}</div></div>
<div class="bottom" style="height:104px"><div class="glass" style="position:absolute;left:46px;right:46px;bottom:30px;height:54px;border-radius:27px;display:flex;justify-content:space-around;align-items:center">${["move", "copy", "cal", "trash", "dots"].map((i) => ic(i, 24, 1.6)).join("")}</div></div>`);
};

export const LIST = [
  ["06", "event-detail", eventDetail],
  ["07", "new-event", newEvent], ["07b", "new-event-date-picker", newEventPicker], ["07c", "new-event-shelf-attachments", shelfPicker],
  ["08", "search-active-recents", searchActive], ["08b", "search-results-filtered", searchResults], ["08c", "search-no-results", searchEmpty],
  ["09", "calendars-sheet", calendarsSheet], ["09b", "calendars-long-press-menu", calendarsLongPress],
  ["10", "tasks", tasks], ["10b", "tasks-swipe-actions", tasksSwipe], ["10c", "new-task", taskNew], ["10d", "task-detail", taskDetail], ["10e", "tasks-long-press-menu", tasksLongPress],
  ["11", "select-bulk-mode", select]
];

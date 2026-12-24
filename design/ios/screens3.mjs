import { CAL, ic, logo, page, topRow, bottomBar, evRow, TODAY_EVENTS, grabber, appmark, MARK, MARK_SHELF, MARK_LETTER, li, sw, calDot, iconTile } from "./lib.mjs";
import { monthGrid } from "./screens1.mjs";

const xBtn = `<div class="gbtn glass">${ic("x", 20)}</div>`;
const backBtn = `<div class="gbtn glass">${ic("chevL", 22, 2.2)}</div>`;
const sheetHead = (left, title, right) => `<div class="sheet-h" style="position:relative">${left}<h2>${title}</h2>${right}</div>`;
const backdropMonth = `<div class="content"><div class="large"><h1>December <span>2026</span></h1><div class="sub">All calendars · Updated just now</div></div>${monthGrid({ top: 226 })}</div>`;
const SELF = (t, v, o = {}) => `<div class="li" style="min-height:${o.sub ? 58 : 50}px"><div class="t"><b style="font-weight:500;font-size:17px">${t}</b>${o.sub ? `<small style="font-size:13px;color:var(--ink3)">${o.sub}</small>` : ""}</div>${o.toggle !== undefined ? sw(o.toggle) : `<div class="v" style="font-size:16.5px">${v || ""}${o.nochev ? "" : `<span style="color:var(--ink3)">${ic("chevUD", 15, 2)}</span>`}</div>`}</div>`;
const R = SELF;
const foot = (t) => `<div style="padding:8px 22px 0;font-size:13.5px;line-height:18px;color:var(--ink3)">${t}</div>`;
const shead = (t) => `<div style="padding:22px 22px 8px;font-size:15px;font-weight:600;color:var(--ink3)">${t}</div>`;
// settings pages are tall sheets: grabber, glass back circle, centred title (Letter's Profile / Appearance / AI Access)
const settingsSheet = (title, body) => `${backdropMonth}<div class="dim" style="background:rgba(0,0,0,.18)"></div>
<div class="sheet" style="top:58px;bottom:0">${grabber()}${sheetHead(backBtn, title, `<span style="width:44px"></span>`)}<div style="overflow:hidden;height:720px;padding-top:4px">${body}</div></div>`;
const navRow = (n, t, v) => `<div class="li" style="min-height:50px">${iconTile(n)}<div class="t"><b style="font-weight:500;font-size:17px">${t}</b></div>${v ? `<div class="v" style="font-size:16px">${v}</div>` : ""}<span class="ch">${ic("chevR", 15, 2.4)}</span></div>`;
const profileCard = `<div class="group"><div class="li" style="min-height:76px"><div class="avatar" style="width:46px;height:46px;font-size:16px">CD</div><div class="t"><b style="font-size:17px">Calendar Demo</b><small>demo@example.com</small></div><span class="ch">${ic("chevR", 15, 2.4)}</span></div></div>`;

// ---- 12 Account sheet (Letter: Account sheet is the settings tree) ----
const treeBody = () => `${profileCard}
<div class="group" style="margin-top:14px">${navRow("at", "Accounts")}${navRow("cal", "Calendar")}${navRow("bell", "Notifications")}${navRow("sun", "Appearance")}</div>
<div class="group" style="margin-top:14px">${navRow("sparkle", "AI Access")}${navRow("info", "About &amp; Data")}</div>`;
export const account = (th) => page(th, `${backdropMonth}<div class="dim" style="background:rgba(0,0,0,.12)"></div>
<div class="sheet" style="top:330px">${grabber()}${sheetHead(`<span style="width:44px"></span>`, "Account", xBtn)}<div style="overflow:hidden;height:480px">${treeBody()}</div></div>`);
export const accountMore = (th) => page(th, `${backdropMonth}<div class="dim" style="background:rgba(0,0,0,.18)"></div>
<div class="sheet" style="top:58px">${grabber()}${sheetHead(`<span style="width:44px"></span>`, "Account", xBtn)}<div style="overflow:hidden;height:720px">${treeBody()}
${shead("Your apps")}<div class="group"><div class="li" style="min-height:50px"><div class="tile">${appmark(MARK, 24)}</div><div class="t"><b style="font-weight:500">Daylight</b></div><span style="color:var(--ink)">${ic("check", 20, 2.6)}</span></div>
<div class="li" style="min-height:50px"><div class="tile">${appmark(MARK_SHELF, 24)}</div><div class="t"><b style="font-weight:500">Shelf</b></div><span class="ch">${ic("arrowR", 17, 2)}</span></div>
<div class="li" style="min-height:50px"><div class="tile">${appmark(MARK_LETTER, 24)}</div><div class="t"><b style="font-weight:500">Letter</b></div><span class="ch">${ic("arrowR", 17, 2)}</span></div></div>
<div class="group" style="margin-top:14px"><div class="li" style="min-height:50px">${iconTile("info")}<div class="t"><b style="font-weight:500">Help &amp; Feedback</b></div><span class="ch">${ic("chevR", 15, 2.4)}</span></div></div>
<div class="group" style="margin-top:14px"><div class="li" style="min-height:50px"><b style="color:var(--red);font-weight:500">Sign Out of Daylight</b></div></div></div></div>`);

export const sProfile = (th) => page(th, settingsSheet("Profile", `<div style="display:flex;flex-direction:column;align-items:center;padding:14px 0 22px"><div class="avatar lg" style="width:84px;height:84px;font-size:30px">CD</div><div style="margin-top:12px;font-size:16px;font-weight:600">Change Photo</div></div>
<div class="group"><div class="li" style="min-height:50px"><div class="t"><b style="font-weight:500">Calendar Demo</b></div></div><div class="li" style="min-height:50px"><div class="t"><b style="font-weight:500">Email</b></div><div class="v" style="font-size:16px">demo@example.com</div></div></div>
${foot("Shared with Letter and Shelf.")}
<div class="group" style="margin-top:16px"><div class="li" style="min-height:50px"><b style="color:var(--red);font-weight:500">Sign Out of Daylight</b></div></div>`));

export const sAccounts = (th) => page(th, settingsSheet("Accounts", `${shead("Signed in")}<div class="group"><div class="li" style="min-height:62px"><div class="avatar sm">CD</div><div class="t"><b style="font-weight:500;font-size:17px">demo@example.com</b><small style="font-size:13px;color:var(--ink3)">Daylight account · also used by Letter and Shelf</small></div></div></div>
${shead("Sign-in methods")}<div class="group"><div class="li" style="min-height:50px"><div class="tile"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg></div><div class="t"><b style="font-weight:500">Google</b></div><div class="v" style="font-size:15px">Connected</div></div>
<div class="li" style="min-height:58px">${iconTile("key")}<div class="t"><b style="font-weight:500">Passkeys</b><small style="font-size:13px;color:var(--ink3)">1 passkey on this iPhone</small></div><span class="ch">${ic("chevR", 15, 2.4)}</span></div><div class="li" style="min-height:50px">${iconTile("lock")}<div class="t"><b style="font-weight:500">Password</b></div><div class="v" style="font-size:15px">Set</div><span class="ch">${ic("chevR", 15, 2.4)}</span></div></div>
${foot("New accounts are created on the web. Sign in with Apple isn’t offered.")}`));

export const sCalendar = (th) => page(th, settingsSheet("Calendar", `${shead("Default view")}<div style="padding:0 16px"><div class="seg" style="height:46px;background:var(--fill)">${["Month", "Week", "Day", "Agenda"].map((v, i) => `<span class="${i === 0 ? "on" : ""}" style="display:grid;place-items:center;font-size:15px">${v}</span>`).join("")}</div></div>${foot("This is the only place to change how your calendar is shown.")}
${shead("Calendar")}<div class="group">${R("Week starts on", "Sunday")}${R("Default calendar", `${calDot("work")}Work`)}${R("Time zone", "Device")}</div>
${shead("New events")}<div class="group">${R("Default duration", "1 hour")}${R("Default alert", "10 minutes before")}${R("Week numbers", "", { toggle: false })}${R("Show declined events", "", { toggle: false })}</div>`));

export const sNotifications = (th) => page(th, settingsSheet("Notifications", `${shead("Event alerts")}<div class="group">${R("Event alerts", "", { toggle: true, sub: "Alert before events start" })}${R("Sound", "Default")}${R("Time-sensitive all-day alerts", "", { toggle: false })}</div>
${shead("Daily summary")}<div class="group">${R("Daily summary", "", { toggle: true, sub: "One notification with your day" })}${R("Deliver at", "8:00 AM")}${R("Include tasks", "", { toggle: true })}</div>
${shead("Tasks")}<div class="group">${R("Task reminders", "", { toggle: true })}</div>
${foot("Allow notifications for Daylight in iOS Settings. Alerts are scheduled on this iPhone.")}`));

export const sAppearance = (th) => page(th, settingsSheet("Appearance", `<div class="group">${R("Theme", "System")}
<div style="padding:12px 16px 16px"><div style="font-size:17px;font-weight:500;margin-bottom:12px">Accent</div><div style="display:flex;justify-content:space-between">${["#191817", "#4C8DFF", "#2BB3A3", "#4FAE5B", "#E0A23A", "#E5534B", "#E5679C", "#9B7BEF"].map((c, i) => `<div style="width:30px;height:30px;border-radius:50%;background:${i === 0 && th === "dark" ? "#F2F1EE" : c};${i === 0 ? "box-shadow:0 0 0 2.5px var(--sheetcard),0 0 0 4.5px #4C8DFF" : ""}"></div>`).join("")}<div style="width:30px;height:30px;border-radius:50%;background:conic-gradient(#E5534B,#E0A23A,#4FAE5B,#4C8DFF,#9B7BEF,#E5534B);display:grid;place-items:center"><i style="width:18px;height:18px;border-radius:50%;background:var(--sheetcard)"></i></div></div></div></div>
${foot("The same look follows you to Letter and Shelf.")}
${shead("Calendar")}<div class="group">${R("Density", "Comfortable")}${R("Event colors", "Calendar colors")}<div style="padding:10px 16px 14px;display:flex;align-items:center;gap:12px;border-top:1px solid var(--line)"><span style="font-size:13px">A</span><div style="flex:1;height:4px;border-radius:2px;background:var(--fill2);position:relative"><i style="position:absolute;left:0;width:34%;top:0;bottom:0;border-radius:2px;background:var(--ink3)"></i><i style="position:absolute;left:30%;top:-12px;width:36px;height:28px;border-radius:14px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25)"></i></div><span style="font-size:20px">A</span></div></div>
${foot("Text follows your iPhone’s Dynamic Type size; this only adjusts event rows.")}`));

const permRow = (t, s, on) => `<div class="li" style="min-height:58px"><div class="t"><b style="font-weight:500;font-size:17px">${t}</b><small style="font-size:13px;color:var(--ink3)">${s}</small></div>${sw(on)}</div>`;
export const sAI = (th) => page(th, settingsSheet("AI Access", `${shead("Connected assistant")}<div class="group"><div class="li" style="min-height:66px"><div class="avatar" style="width:40px;height:40px">${ic("sparkle", 20, 1.7)}</div><div class="t"><b style="font-weight:600">Muse</b><small style="font-size:13px;color:var(--ink3)">Last used 38 min ago</small></div></div></div>
${shead("Permissions")}<div class="group">${permRow("Read", "Calendars and events", true)}${permRow("Search", "Find events and tasks", true)}${permRow("Tasks", "Read your task lists", true)}</div>
${shead("Off unless you turn them on")}<div class="group">${permRow("Create and edit events", "Add or change events", false)}${permRow("Create and edit tasks", "Add or complete tasks", false)}${permRow("Delete", "Remove events and tasks", false)}${permRow("Send invitations", "Invitations can’t be taken back", false)}</div>
${foot("Only you can turn these on. Every action appears in the activity log.")}
<div class="group" style="margin-top:14px"><div class="li" style="min-height:50px"><b style="color:var(--red);font-weight:500">Revoke Access</b></div></div>`));

export const sAbout = (th) => page(th, settingsSheet("About &amp; Data", `<div style="display:flex;flex-direction:column;align-items:center;padding:8px 0 16px"><div style="width:72px;height:72px;border-radius:20px;background:#141414;color:#fff;display:grid;place-items:center">${logo(50)}</div><div style="font-size:20px;font-weight:700;margin-top:10px">Daylight</div><div style="font-size:14px;color:var(--ink3)">Version 1.0 (sample)</div></div>
<div class="group"><div class="li" style="min-height:58px"><div class="t"><b style="font-weight:500">Sync</b><small style="font-size:13px;color:var(--ink3)">Saved to your Daylight account · just now</small></div><span style="width:9px;height:9px;border-radius:50%;background:#34C759"></span></div></div>
${shead("Your data")}<div class="group">${navRow("down", "Export calendar (.ics)")}${navRow("share", "Import events")}${navRow("folder", "Attachments in Shelf")}</div>
${shead("Legal")}<div class="group">${navRow("lock", "Privacy Policy")}${navRow("doc", "Terms of Service")}</div>
<div class="group" style="margin-top:16px"><div class="li" style="min-height:50px"><b style="color:var(--red);font-weight:500">Delete Account…</b></div></div>`));

// ---- 13 Notifications ----
const appIcon = `<div style="width:40px;height:40px;border-radius:10px;background:#111;color:#fff;display:grid;place-items:center;flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)">${appmark(MARK, 26)}</div>`;
const note = (title, body, when = "now", extra = "") => `<div class="glass" style="border-radius:26px;padding:14px 16px;display:flex;gap:12px;align-items:flex-start">${appIcon}<div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:16px;font-weight:600">${title}</b><span style="font-size:13px;color:var(--ink2)">${when}</span></div><div style="font-size:15px;line-height:20px;color:var(--ink);margin-top:2px">${body}</div>${extra}</div></div>`;
const lock = (inner) => `<div style="position:absolute;inset:0;background:var(--wall)"></div>
<div style="position:absolute;left:0;right:0;top:88px;text-align:center"><div style="font-size:16px;font-weight:600;opacity:.8">Wednesday, December 23</div><div style="font-size:92px;line-height:96px;font-weight:600;letter-spacing:-2px;margin-top:2px">9:41</div></div>
<div style="position:absolute;left:12px;right:12px;top:300px;display:flex;flex-direction:column;gap:10px">${inner}</div>
<div style="position:absolute;left:44px;bottom:60px;width:50px;height:50px;border-radius:50%;background:var(--glass);backdrop-filter:blur(20px);display:grid;place-items:center">${ic("sparkle", 22, 1.6)}</div><div style="position:absolute;right:44px;bottom:60px;width:50px;height:50px;border-radius:50%;background:var(--glass);backdrop-filter:blur(20px);display:grid;place-items:center">${ic("cal", 22, 1.6)}</div>`;
export const notifReminder = (th) => page(th, lock(`<div style="font-size:15px;font-weight:600;padding:0 10px">Notification Center</div>
${note("Team planning", `In 10 minutes · 10 AM – 11 AM<br><span style="color:var(--ink2)">Meeting room 2 · Work</span>`, "9:50 AM", `<div style="display:flex;gap:8px;margin-top:10px"><span class="chip" style="background:var(--fill2)">Snooze</span><span class="chip" style="background:var(--fill2)">Open</span></div>`)}
${note("Send the weekly update", "Task due today at 5 PM", "9:00 AM")}`));
export const notifSummary = (th) => page(th, lock(`<div class="glass" style="border-radius:30px;padding:16px 18px"><div style="display:flex;gap:12px;align-items:center">${appIcon}<div style="flex:1"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:16px">Your day</b><span style="font-size:13px;color:var(--ink2)">8:00 AM</span></div><div style="font-size:15px;color:var(--ink)">6 events · 3 tasks due</div></div></div>
<div style="margin-top:14px;border-top:1px solid var(--line)">${[["9:00", "Morning check-in", "work"], ["10:00", "Team planning", "work"], ["12:30", "Lunch", "personal"], ["2:00", "Focus time", "projects"]].map(([t, n, k]) => `<div style="display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)"><span style="width:4px;height:22px;border-radius:2px;background:${CAL[k].c}"></span><span style="width:44px;font-size:14px;font-weight:600">${t}</span><span style="font-size:15px">${n}</span></div>`).join("")}<div style="padding-top:10px;font-size:14px;color:var(--ink2)">+ 2 more events</div></div></div>`));


// ---- 15 States ----
const emptyMark = `<div style="width:84px;height:84px;border-radius:50%;background:var(--fill);display:grid;place-items:center;color:var(--ink3);margin:0 auto 18px">${logo(46)}</div>`;
const pl = `<div class="pills" style="top:174px"><div class="pill on">${ic("cal", 16, 2)}All <span style="opacity:.6;font-weight:500;font-size:13px">0</span></div><div class="pill"><span class="d" style="background:${CAL.personal.c}"></span>Personal</div><div class="pill"><span class="d" style="background:${CAL.work.c}"></span>Work</div><div class="pill"><span class="d" style="background:${CAL.family.c}"></span>Family</div></div>`;
const mh = `<div class="large"><h1>December <span>2026</span></h1><div class="sub">All calendars · Updated just now</div></div>`;
export const emptyDay = (th) => page(th, `<div class="content">${mh}${pl}${monthGrid({ top: 226, sel: 27 })}
<div style="position:absolute;left:0;right:0;top:552px;text-align:center"><div class="lh" style="text-align:left;padding-top:0">Sunday · Dec 27</div><div style="height:26px"></div>${emptyMark}<div style="font-size:21px;font-weight:700">Nothing planned</div><div style="font-size:16px;color:var(--ink2);margin-top:6px">A clear day. Add something when you’re ready.</div></div></div>
<div class="topbar">${topRow()}</div>${bottomBar()}`);
const sk = (w, h = 14, r = 7, extra = "") => `<div class="skel" style="width:${w};height:${h}px;border-radius:${r}px;${extra}"></div>`;
export const loading = (th) => page(th, `<div class="content"><div class="large"><h1>December <span>2026</span></h1><div class="sub">All calendars · Updating…</div></div>
<div class="pills" style="top:174px">${[64, 96, 76, 84].map((w) => `<div class="skel" style="width:${w}px;height:34px;border-radius:17px"></div>`).join("")}</div>
<div style="position:absolute;left:12px;right:12px;top:226px"><div style="display:flex;padding-bottom:6px">${Array(7).fill(0).map(() => `<div style="flex:1;display:grid;place-items:center">${sk("12px", 10, 5)}</div>`).join("")}</div><div style="height:1px;background:var(--line);margin:0 -2px 4px"></div>
${Array(5).fill(0).map(() => `<div style="display:flex;height:54px">${Array(7).fill(0).map(() => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;padding-top:5px;gap:7px">${sk("30px", 30, 15)}${sk("14px", 5, 3)}</div>`).join("")}</div>`).join("")}</div>
<div style="position:absolute;left:0;right:0;top:552px"><div style="padding:0 20px 12px">${sk("150px", 14, 7)}</div>${[0, 1, 2].map(() => `<div class="ev" style="padding:13px 20px"><div style="width:50px">${sk("40px", 16, 6, "margin-left:auto")}</div><div class="bar skel" style="width:4px"></div><div class="tx" style="display:flex;flex-direction:column;gap:7px">${sk("62%", 17, 7)}${sk("40%", 13, 6)}</div></div>`).join("")}</div></div>
<div class="topbar">${topRow()}</div>${bottomBar()}`);
export const offline = (th) => page(th, `<div class="content">${mh.replace("Updated just now", "Saved events")}${pl.replace("opacity:.6;font-weight:500;font-size:13px\">0", "opacity:.6;font-weight:500;font-size:13px\">6")}
${monthGrid({ top: 226 })}<div style="position:absolute;left:0;right:0;top:552px"><div class="lh" style="padding-top:0">Today · Wed, Dec 23</div><div class="group flat">${TODAY_EVENTS.slice(0, 3).map((e) => evRow(e)).join("")}</div></div></div>
<div class="topbar">${topRow()}</div>
<div class="glass" style="position:absolute;z-index:62;left:14px;right:14px;bottom:92px;height:50px;border-radius:25px;display:flex;align-items:center;gap:10px;padding:0 18px;font-size:15px;font-weight:600">${ic("wifioff", 19)}Offline · showing saved events<span style="margin-left:auto;color:var(--ink2)">Retry</span></div>${bottomBar()}`);
export const loadError = (th) => page(th, `<div class="content">
<div style="position:absolute;left:36px;right:36px;top:290px;text-align:center"><div style="width:84px;height:84px;border-radius:50%;background:var(--fill);display:grid;place-items:center;margin:0 auto 20px;color:var(--ink2)">${ic("refresh", 36, 1.6)}</div><div style="font-size:22px;font-weight:700">Couldn’t load your calendar</div><div style="font-size:16px;line-height:22px;color:var(--ink2);margin-top:8px">Your events are safe. Check your connection and try again.</div>
<div style="margin:26px auto 0;height:52px;width:190px;border-radius:26px;background:var(--island);color:var(--on-island);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:17px">Try Again</div><div style="margin-top:16px;font-size:15px;font-weight:600;color:var(--ink2)">Open saved events</div></div></div>
<div class="topbar">${topRow(undefined, { pill: null })}</div>`);
export const tasksEmpty = (th) => page(th, `<div class="content"><div class="large"><h1>Tasks</h1><div class="sub">Nothing open</div></div><div class="pills" style="top:174px"><div class="pill on">${ic("task", 16, 2)}All <span style="opacity:.6;font-weight:500;font-size:13px">0</span></div><div class="pill">Today</div><div class="pill">Scheduled</div><div class="pill">Done</div></div>
<div style="position:absolute;left:36px;right:36px;top:330px;text-align:center"><div style="width:84px;height:84px;border-radius:50%;background:var(--fill);display:grid;place-items:center;margin:0 auto 18px;color:var(--ink3)">${ic("task", 40, 1.5)}</div><div style="font-size:21px;font-weight:700">All clear</div><div style="font-size:16px;color:var(--ink2);margin-top:6px">No open tasks. Add one with the + button.</div></div></div>
<div class="topbar">${topRow(undefined, { left: "chevL", pill: "Select" })}</div>${bottomBar({ ph: "Search tasks" })}`);
export const agendaEmpty = (th) => page(th, `<div class="content"><div class="large"><h1>Agenda</h1><div class="sub">Next 3 weeks · 0 events</div></div><div style="position:absolute;left:36px;right:36px;top:330px;text-align:center">${emptyMark}<div style="font-size:21px;font-weight:700">Your agenda is clear</div><div style="font-size:16px;color:var(--ink2);margin-top:6px">Nothing coming up in the next 3 weeks.</div></div></div>
<div class="topbar">${topRow(undefined, { pill: "Select" })}</div>${bottomBar()}`);
export const calendarsEmpty = (th) => page(th, `${backdropMonth}<div class="dim" style="background:rgba(0,0,0,.12)"></div><div class="sheet" style="top:380px">${grabber()}${sheetHead(`<span style="width:44px"></span>`, "Calendars", xBtn)}
<div style="padding:26px 36px 60px;text-align:center"><div style="width:72px;height:72px;border-radius:50%;background:var(--fill);display:grid;place-items:center;margin:0 auto 14px;color:var(--ink3)">${ic("cal", 32, 1.5)}</div><div style="font-size:20px;font-weight:700">No calendars yet</div><div style="font-size:15.5px;color:var(--ink2);margin-top:6px;line-height:21px">Create a calendar to start adding events.</div><div class="gpill prom glass" style="margin-top:18px">${ic("plus", 18, 2.4)}New Calendar</div></div></div>`);

export const LIST = [
  ["12", "account-sheet", account], ["12b", "account-sheet-expanded", accountMore], ["12c", "settings-profile", sProfile], ["12d", "settings-accounts", sAccounts],
  ["12e", "settings-calendar", sCalendar], ["12f", "settings-notifications", sNotifications], ["12g", "settings-appearance", sAppearance],
  ["12h", "settings-ai-access", sAI], ["12i", "settings-about-data", sAbout],
  ["13", "notification-event-reminder", notifReminder], ["13b", "notification-daily-summary", notifSummary],
  ["15", "state-empty-day", emptyDay], ["15b", "state-loading-skeleton", loading], ["15c", "state-offline", offline], ["15d", "state-load-error", loadError],
  ["15e", "state-tasks-empty", tasksEmpty], ["15f", "state-agenda-empty", agendaEmpty], ["15g", "state-calendars-empty", calendarsEmpty]
];

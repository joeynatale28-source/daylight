/* Pure helpers, no DOM and no app state, loaded before app.js (and by tests/parse.test.mjs in Node):
     daylightParse.time("6:47p")            -> minutes after midnight, or null
     daylightParse.quickAdd("dentist tue 8am", now) -> {title, date, start, end, allDay} or null
     daylightParse.rule / ruleText / ruleDays        -> custom repeat rules, kept in the standard RRULE form
   A custom repeat is stored as a normal iCalendar rule in `rrule` (FREQ, INTERVAL, BYDAY, COUNT) next to the simple `repeat` word, so the
   .ics export, the calendar feed and any app that only knows the simple word all keep working. */
(function (root) {
  "use strict";
  var CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  var DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var FREQS = { DAILY: "daily", WEEKLY: "weekly", MONTHLY: "monthly", YEARLY: "yearly" };
  var UNITS = { daily: "day", weekly: "week", monthly: "month", yearly: "year" };

  /* ---------- time ---------- */
  /* near: minutes the answer should be close to when neither am nor pm was typed (the time already in the field).
     Without it, 7 to 11 is morning and 12 to 6 is afternoon. */
  function time(text, near) {
    var t = String(text == null ? "" : text).trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
    if (!t) return null;
    if (t === "noon") return 720;
    if (t === "midnight") return 0;
    var m = /^(\d{1,2})(?::?(\d{2}))?\s?(a|p|am|pm)?$/.exec(t);
    if (!m) return null;
    var h = +m[1], min = m[2] ? +m[2] : 0, ap = m[3] ? m[3].charAt(0) : "";
    if (min > 59) return null;
    if (ap) {
      if (h < 1 || h > 12) return null;
      return (h % 12 + (ap === "p" ? 12 : 0)) * 60 + min;
    }
    if (h > 23) return null;
    if (h === 0 || h > 12 || /^0\d/.test(m[1])) return h * 60 + min;
    var am = (h % 12) * 60 + min, pm = am + 720;
    if (near != null) return Math.abs(am - near) < Math.abs(pm - near) ? am : pm;
    return h >= 7 && h <= 11 ? am : pm;
  }

  /* ---------- quick add ---------- */
  var DOW = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
  var MON = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
  function day(y, m, d) { var x = new Date(y, m, d); return x.getMonth() === m && x.getDate() === d ? x : null; }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  /* now: the current date and time. duration: minutes an event lasts when no end is typed. Returns null when the text has no date and no
     time, or nothing left to call the event. */
  function quickAdd(text, now, duration) {
    var s = " " + String(text || "").replace(/\s+/g, " ").trim() + " ", today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var date = null, start = null, end = null, allDay = false, mins = null;
    function take(re, fn) { var m = re.exec(s); if (!m) return false; if (fn(m) === false) return false; s = s.slice(0, m.index) + " " + s.slice(m.index + m[0].length); return true; }
    var clock = "(\\d{1,2}(?::\\d{2})?\\s?(?:am|pm)|\\d{1,2}(?::\\d{2})?[ap]|\\d{1,2}:\\d{2}|noon|midnight)", loose = "(\\d{1,2}(?::\\d{2})?(?:\\s?(?:am|pm)|[ap])?|noon|midnight)";
    take(/ (?:all day|all-day)(?= )/i, function () { allDay = true; });
    take(/ for (\d+(?:\.\d+)?)\s?(m|min|mins|minutes?|h|hr|hrs|hours?)(?= )/i, function (m) { mins = Math.round(+m[1] * (/^h/i.test(m[2]) ? 60 : 1)); if (!(mins > 0 && mins <= 1440)) { mins = null; return false; } });
    /* a range: "6:45-8pm", "9am to 10:30", "from 3 to 4pm" (at least one side must look like a time) */
    if (!allDay) take(new RegExp(" (?:from |at |@ ?)?" + loose + " ?(?:-|–|to|until|till) ?" + loose + "(?= )", "i"), function (m) {
      if (!/[apn:]/i.test(m[1] + m[2])) return false;
      var b = time(m[2]), half = /[ap]m?$/i.exec(m[2].trim()), a;
      if (/[apn]/i.test(m[1]) || /^\d{1,2}:\d{2}$/.test(m[1]) && !half) a = time(m[1]);
      else { a = time(m[1].trim() + (half ? half[0] : "")); if (a != null && b != null && a >= b) a = time(m[1].trim() + (/^p/i.test(half ? half[0] : "") ? "am" : "pm")); }
      if (a == null || b == null) return false;
      if (!half && !/noon|midnight/i.test(m[2])) b = time(m[2], a + 60);
      start = a; end = b;
    });
    if (start == null && !allDay) take(new RegExp(" (?:at |@ ?)?" + clock + "(?= )", "i"), function (m) { start = time(m[1]); return start != null; });
    if (start == null && !allDay) take(/ (?:at |@ ?)(\d{1,2})(?= )/i, function (m) { start = time(m[1]); return start != null; });
    take(/ (?:on )?(today|tonight|tomorrow|tmrw|tmr)(?= )/i, function (m) { date = /^to(day|night)$/i.test(m[1]) ? today : plus(today, 1); }) ||
    take(/ (?:on )?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?(?= )/i, function (m) {
      var mo = MON[m[1].toLowerCase()], y = m[3] ? +m[3] : today.getFullYear(), d = day(y, mo, +m[2]);
      if (d && !m[3] && d < today) d = day(y + 1, mo, +m[2]);
      if (!d) return false; date = d;
    }) ||
    take(/ (?:on )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?= )/, function (m) {
      var y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : today.getFullYear(), d = day(y, +m[1] - 1, +m[2]);
      if (d && !m[3] && d < today) d = day(y + 1, +m[1] - 1, +m[2]);
      if (!d) return false; date = d;
    }) ||
    take(/ (?:on |this )?(next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|weds|wed|thurs|thur|thu|fri|sat)(?= )/i, function (m) {
      var ahead = (DOW[m[2].toLowerCase()] - today.getDay() + 7) % 7;
      if (ahead === 0 && (m[1] || (start != null && start <= now.getHours() * 60 + now.getMinutes()))) ahead = 7;
      date = plus(today, ahead);
    });
    if (!date && start == null) return null;
    var title = s.replace(/\s+/g, " ").trim().replace(/^(?:at|on|from)\s+/i, "").replace(/\s+(?:at|on|from)$/i, "").trim();
    if (!title) return null;
    title = title.charAt(0).toUpperCase() + title.slice(1);
    if (!date) date = start <= now.getHours() * 60 + now.getMinutes() ? plus(today, 1) : today;   /* a time that has passed today means tomorrow */
    if (start == null) return { title: title, allDay: true, hasTime: false, date: date, start: date, end: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59) };
    var from = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(start / 60), start % 60);
    var len = end != null ? (end - start + 1440) % 1440 || 1440 : mins || duration || 60;
    return { title: title, allDay: false, hasTime: true, date: date, start: from, end: new Date(from.getFullYear(), from.getMonth(), from.getDate(), from.getHours(), from.getMinutes() + len) };
  }

  /* ---------- repeat rules ---------- */
  /* What this app can draw exactly: every N days, weeks (on chosen weekdays), months or years, ending never, on a date or after N times.
     Returns null for a plain "every day/week/month/year" with nothing else to say, and for parts it does not know (those keep the old,
     plain behaviour of the frequency word). */
  function rule(ev) {
    if (!ev || ev.recurrenceId || !ev.rrule) return null;
    var f = {};
    String(ev.rrule).replace(/^RRULE:/i, "").split(";").forEach(function (p) { var i = p.indexOf("="); if (i > 0) f[p.slice(0, i).toUpperCase()] = p.slice(i + 1).toUpperCase(); });
    var freq = FREQS[f.FREQ];
    if (!freq || (ev.repeat && ev.repeat !== freq)) return null;
    if (f.BYMONTHDAY || f.BYMONTH || f.BYSETPOS || f.BYWEEKNO || f.BYYEARDAY) return null;
    var days = f.BYDAY ? f.BYDAY.split(",").map(function (c) { return CODES.indexOf(c); }) : [];
    if (days.indexOf(-1) !== -1 || (days.length && freq !== "weekly" && freq !== "daily")) return null;
    var until = null, u = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(f.UNTIL || "");
    if (u) until = u[4] ? (u[7] ? new Date(Date.UTC(+u[1], +u[2] - 1, +u[3], +u[4], +u[5], +u[6])) : new Date(+u[1], +u[2] - 1, +u[3], +u[4], +u[5], +u[6])) : new Date(+u[1], +u[2] - 1, +u[3], 23, 59, 59);
    var r = { freq: freq, interval: Math.max(1, parseInt(f.INTERVAL, 10) || 1), days: days.sort(function (a, b) { return a - b; }), count: Math.max(0, parseInt(f.COUNT, 10) || 0), until: until, weekStart: Math.max(0, CODES.indexOf(f.WKST || "MO")) };
    return r.interval > 1 || r.days.length || r.count || r.until ? r : null;
  }
  function ruleString(r) {
    if (!r || !(r.interval > 1 || (r.days || []).length || r.count)) return null;
    return "FREQ=" + r.freq.toUpperCase() + (r.interval > 1 ? ";INTERVAL=" + r.interval : "") + (r.freq === "weekly" && r.days.length ? ";BYDAY=" + r.days.map(function (d) { return CODES[d]; }).join(",") : "") +
      (r.count ? ";COUNT=" + r.count : "") + (r.freq === "weekly" && r.interval > 1 ? ";WKST=" + CODES[r.weekStart || 0] : "");
  }
  function list(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function ruleText(r) {
    var unit = UNITS[r.freq], text = r.interval > 1 ? "Every " + (r.interval === 2 ? "other " + unit : r.interval + " " + unit + "s") : "Every " + unit;
    if (r.days && r.days.length) {
      if (r.interval === 1 && r.days.join() === "1,2,3,4,5") return "Every weekday";
      text = r.interval === 1 ? "Every " + list(r.days.map(function (d) { return DAY_NAMES[d]; })) : text + " on " + list(r.days.map(function (d) { return DAY_NAMES[d]; }));
    }
    return text;
  }
  /* Every start of a custom series up to (not including) `before`, oldest first, from the event's own start. The event's own start always
     counts as the first one. each(date, n) may return false to stop. */
  function walk(ev, r, before, each) {
    var s = new Date(ev.start), y = s.getFullYear(), m = s.getMonth(), d = s.getDate(), hh = s.getHours(), mm = s.getMinutes(), n = 0, guard = 0;
    function at(yy, mo, dd) { return new Date(yy, mo, dd, hh, mm); }
    function emit(x) {
      if (x >= before || (r.until && x > r.until) || (r.count && n >= r.count)) return false;
      n++; return each(x, n) !== false;
    }
    if (r.freq === "weekly") {
      var days = r.days.length ? r.days : [s.getDay()], back = (s.getDay() - r.weekStart + 7) % 7;
      var order = days.map(function (x) { return (x - r.weekStart + 7) % 7; }).sort(function (a, b) { return a - b; });
      if (days.indexOf(s.getDay()) === -1 && !emit(s)) return;
      for (var w = 0; guard++ < 6000; w += r.interval) for (var i = 0; i < order.length; i++) {
        var x = at(y, m, d - back + w * 7 + order[i]);
        if (x < s) continue;
        if (!emit(x)) return;
      }
      return;
    }
    if (r.freq === "daily") {
      for (var k = 0; guard++ < 20000; k += r.interval) {
        var q = at(y, m, d + k);
        if (r.days.length && k && r.days.indexOf(q.getDay()) === -1) { if (q >= before) return; continue; }
        if (!emit(q)) return;
      }
      return;
    }
    for (var j = 0; guard++ < 6000; j += r.interval) {
      var z = r.freq === "monthly" ? at(y, m + j, d) : at(y + j, m, d);
      if (z.getDate() !== d) { if (z >= before) return; continue; }   /* no 31st this month, no Feb 29 this year */
      if (!emit(z)) return;
    }
  }
  root.daylightParse = { time: time, quickAdd: quickAdd, rule: rule, ruleString: ruleString, ruleText: ruleText, walk: walk, DAY_NAMES: DAY_NAMES };
})(typeof window !== "undefined" ? window : globalThis);

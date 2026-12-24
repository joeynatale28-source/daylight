// Shared tokens, icons and components for the Daylight iOS mockups (HTML rendered to PNG; not app code).
export const W = 393, H = 852;

export const CAL = {
  personal: { name: "Personal", c: "#2BB3A3" },
  work: { name: "Work", c: "#4C8DFF" },
  family: { name: "Family", c: "#4FAE5B" },
  projects: { name: "Projects", c: "#9B7BEF" },
  holidays: { name: "Holidays", c: "#E0A23A" }
};

export const MARK = '<path d="M96 336a160 160 0 0 1 320 0z"/><rect x="64" y="368" width="384" height="24"/>';
export const MARK_SHELF = '<path d="M96 120a8 8 0 0 1 8-8h64a8 8 0 0 1 8 8v216H96z"/><path d="M196 184a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v152h-64z"/><path d="M274 159a8 8 0 0 1 5-10l59-20a8 8 0 0 1 10 5l66 202h-81z"/><rect x="64" y="368" width="384" height="24"/>';
export const MARK_LETTER = '<mask id="lm"><rect width="512" height="512" fill="white"/><path d="M112 176l144 104 144-104v36L256 316 112 212z" fill="black"/></mask><rect x="96" y="152" width="320" height="208" rx="12" mask="url(#lm)"/><rect x="64" y="392" width="384" height="24"/>';
export const logo = (s = 28, extra = "") => `<svg class="logo" width="${s}" height="${s}" viewBox="0 0 512 512" fill="currentColor" ${extra}>${MARK}</svg>`;
export const appmark = (p, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 512 512" fill="currentColor">${p}</svg>`;

const I = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  chevR: '<path d="m9 5 7 7-7 7"/>', chevL: '<path d="m15 5-7 7 7 7"/>', chevD: '<path d="m5 9 7 7 7-7"/>',
  chevUD: '<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
  repeat: '<path d="m17 2 3 3-3 3"/><path d="M20 5H9a5 5 0 0 0-5 5v1"/><path d="m7 22-3-3 3-3"/><path d="M4 19h11a5 5 0 0 0 5-5v-1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  clip: '<path d="m21 11.5-8.6 8.6a5 5 0 0 1-7-7l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.3-2.3l7.9-7.9"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H16"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  task: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.5"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
  sparkle: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>',
  dots: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="12" r=".6" fill="currentColor"/><circle cx="12" cy="12" r=".6" fill="currentColor"/><circle cx="16" cy="12" r=".6" fill="currentColor"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M11 18.5h2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  down: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2.2h7.2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="m4.5 8 7.5 5.5L19.5 8"/>',
  flag: '<path d="M5 21V4M5 5h12l-2.5 4 2.5 4H5"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  wifioff: '<path d="M2 8.8a15 15 0 0 1 4-2.4M22 8.8a15 15 0 0 0-8-3.7M5.5 12.6a10 10 0 0 1 3-1.7M18.5 12.6a10 10 0 0 0-3.2-1.8M9 16.4a5 5 0 0 1 6 0M12 20h.01M3 3l18 18"/>',
  doc: '<path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  sort: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  move: '<path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2.2h7.2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="m11 14 2.5-2.5M13.5 11.5 11 9"/>',
  pencil: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.5M4 4v4h4M4 13a8 8 0 0 0 14.5 3.5M20 20v-4h-4"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  today: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/>'
};
export const ic = (n, s = 22, sw = 1.8) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;

export const CSS = `
*{box-sizing:border-box;margin:0;padding:0;-webkit-font-smoothing:antialiased}
:root{--bg:#F6F5F1;--card:#FFFEFA;--card2:#EFEEE9;--ink:#191817;--ink2:#5E5B55;--ink3:#8E8B84;--line:rgba(40,36,28,.10);--fill:rgba(60,56,48,.075);--fill2:rgba(60,56,48,.12);
 --glass:rgba(255,254,250,.55);--glassb:rgba(255,255,255,.75);--glassb2:rgba(40,36,28,.06);--gshadow:0 10px 30px rgba(36,30,20,.13),0 1px 3px rgba(36,30,20,.08);
 --island:#191817;--on-island:#FFFEFA;--red:#E5483F;--sheet:rgba(244,243,239,.94);--sheetcard:#FFFEFA;--key:#FFFFFF;--key2:#C9C8C4;--kb:rgba(213,212,208,.9);--evA:.15;--shadow-card:0 1px 2px rgba(40,34,20,.05);--wall:linear-gradient(160deg,#cfd6dc,#e9dfd2 55%,#c9d3d0)}
[data-theme=dark]{--bg:#121212;--card:#1E1E1E;--card2:#2A2A2A;--ink:#F2F1EE;--ink2:#B1AEA8;--ink3:#7C7974;--line:rgba(255,255,255,.08);--fill:rgba(255,255,255,.08);--fill2:rgba(255,255,255,.13);
 --glass:rgba(58,58,58,.45);--glassb:rgba(255,255,255,.16);--glassb2:rgba(255,255,255,.04);--gshadow:0 10px 30px rgba(0,0,0,.45),0 1px 3px rgba(0,0,0,.3);
 --island:#F2F1EE;--on-island:#121212;--red:#FF6259;--sheet:rgba(28,28,28,.95);--sheetcard:#272727;--key:#4A4A4C;--key2:#323234;--kb:rgba(40,40,42,.92);--evA:.26;--shadow-card:none;--wall:linear-gradient(160deg,#1c2430,#2a2530 55%,#1b2a2a)}
html,body{width:${W}px;height:${H}px;background:var(--bg)}
body{font-family:-apple-system,"SF Pro Text","SF Pro",Inter,system-ui,sans-serif;color:var(--ink);font-size:17px;letter-spacing:-.011em;overflow:hidden}
.scr{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:var(--bg)}
.abs{position:absolute}
.ic{display:block;flex:none}
.logo{display:block}
/* status bar + chrome */
.status{position:absolute;top:0;left:0;right:0;height:54px;z-index:80;display:flex;justify-content:space-between;align-items:center;padding:6px 34px 0 46px;font-weight:600;font-size:16.5px;letter-spacing:-.02em;pointer-events:none}
.status .r{display:flex;gap:6px;align-items:center}
.island{position:absolute;top:11px;left:50%;width:124px;height:36px;margin-left:-62px;border-radius:20px;background:#000;z-index:90}
.home-ind{position:absolute;bottom:8px;left:50%;width:138px;height:5px;margin-left:-69px;border-radius:3px;background:var(--ink);opacity:.9;z-index:95}
/* Liquid Glass control layer (bars, search, island, sheets only) */
.glass{background:var(--glass);backdrop-filter:blur(26px) saturate(190%);-webkit-backdrop-filter:blur(26px) saturate(190%);border:1px solid var(--glassb);box-shadow:var(--gshadow),inset 0 1px 0 var(--glassb),inset 0 -1px 0 var(--glassb2)}
.gbtn{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:var(--ink)}
.gpill{height:44px;border-radius:22px;padding:0 18px;display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:16.5px;color:var(--ink)}
.gpill.prom{background:var(--island);color:var(--on-island);border-color:transparent}
.topbar{position:absolute;left:0;right:0;top:0;z-index:60;height:110px;pointer-events:none}
.topbar>*{pointer-events:auto}
.topbar .row{position:absolute;left:16px;right:16px;top:58px;display:flex;justify-content:space-between;align-items:center;height:44px}
.topbar.scrolled{height:112px}
.topbar.scrolled::before{content:"";position:absolute;inset:0 0 -26px 0;background:linear-gradient(var(--bg) 8%,color-mix(in srgb,var(--bg) 62%,transparent) 62%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);-webkit-mask:linear-gradient(#000 62%,transparent);mask:linear-gradient(#000 62%,transparent)}
.topbar .inline-title{position:absolute;left:0;right:0;top:58px;height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:600;font-size:17px;line-height:1.15}
.topbar .inline-title small{font-weight:400;font-size:12px;color:var(--ink3)}
.avatar{width:36px;height:36px;border-radius:50%;background:var(--fill2);color:var(--ink2);display:grid;place-items:center;font-weight:600;font-size:13.5px;letter-spacing:0}
.avatar.lg{width:84px;height:84px;font-size:30px}.avatar.ink{background:var(--ink);color:var(--on-island)}
.avatar.sm{width:32px;height:32px;font-size:12px}
.large{position:absolute;left:20px;right:20px;top:110px;display:flex;align-items:baseline;justify-content:space-between}
.large h1{font-size:34px;line-height:41px;font-weight:700;letter-spacing:.2px}.large .sub{position:absolute;left:0;top:42px;font-size:12px;line-height:15px;color:var(--ink3);font-weight:500;white-space:nowrap}
.large h1 span{color:var(--ink3);font-weight:600}
.today-btn{font-size:16px;font-weight:600;padding:7px 14px;border-radius:18px;background:var(--fill);color:var(--ink)}
.pills{position:absolute;left:0;right:0;display:flex;gap:8px;padding:0 20px;overflow:hidden}
.pill{height:34px;border-radius:17px;padding:0 14px;display:inline-flex;align-items:center;gap:7px;font-size:15px;font-weight:600;background:var(--fill);color:var(--ink2);white-space:nowrap}
.pill.on{background:var(--ink);color:var(--on-island)}
.pill .d{width:9px;height:9px;border-radius:50%}
/* bottom controls */
.bottom{position:absolute;left:0;right:0;bottom:0;height:118px;z-index:60;pointer-events:none}
.bottom::before{content:"";position:absolute;inset:0;background:linear-gradient(transparent,color-mix(in srgb,var(--bg) 70%,transparent) 55%,var(--bg));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);-webkit-mask:linear-gradient(transparent,#000 55%);mask:linear-gradient(transparent,#000 55%)}
.search{position:absolute;left:14px;right:72px;bottom:30px;height:50px;border-radius:25px;display:flex;align-items:center;gap:10px;padding:0 18px;color:var(--ink3);font-size:17px}
.search.on{right:82px;color:var(--ink)}
.fab{position:absolute;right:14px;bottom:30px;width:50px;height:50px;border-radius:50%;display:grid;place-items:center;color:var(--ink);background:var(--glass);backdrop-filter:blur(26px) saturate(190%);-webkit-backdrop-filter:blur(26px) saturate(190%);border:1px solid var(--glassb);box-shadow:var(--gshadow),inset 0 1px 0 var(--glassb)}
/* content */
.content{position:absolute;left:0;right:0;top:0;bottom:0;overflow:hidden}
.group{background:var(--card);border-radius:22px;margin:0 16px;box-shadow:var(--shadow-card);overflow:hidden}
[data-theme=dark] .group{box-shadow:none}
.sec{font-size:13px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--ink3);padding:0 36px 8px;margin-top:24px}
.sec.big{text-transform:none;font-size:20px;font-weight:700;color:var(--ink);letter-spacing:.1px;padding-bottom:10px}
.li{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 16px;position:relative}
.li+.li::before{content:"";position:absolute;top:0;left:16px;right:0;height:1px;background:var(--line)}
.li .t{flex:1;min-width:0}
.li .t b{font-weight:600;display:block;font-size:17px;line-height:22px}
.li .t small{display:block;font-size:14px;color:var(--ink2);line-height:19px}
.li .v{color:var(--ink3);font-size:17px;display:flex;align-items:center;gap:6px}
.li .ch{color:var(--ink3)}
.tile{width:30px;height:30px;display:grid;place-items:center;color:var(--ink);flex:none}
.sw{width:51px;height:31px;border-radius:16px;background:var(--fill2);position:relative;flex:none}
.sw::after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 5px rgba(0,0,0,.25)}
.sw.on{background:#34C759}
[data-theme=dark] .sw.on{background:#30D158}
.sw.on::after{left:22px}
.seg{display:flex;background:var(--fill);border-radius:12px;padding:3px;gap:2px}
.seg span{flex:1;text-align:center;font-size:14px;font-weight:600;padding:7px 4px;border-radius:9px;color:var(--ink2)}
.seg span.on{background:var(--card);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.14)}
[data-theme=dark] .seg span.on{background:#4a4a4a}
.dot{width:10px;height:10px;border-radius:50%;flex:none}
.cchk{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none}
.cchk.off{background:transparent!important;border:2px solid var(--fill2);color:transparent}
/* event rows */
.ev{display:flex;gap:12px;padding:12px 16px;position:relative;align-items:stretch}
.ev+.ev::before{content:"";position:absolute;top:0;left:16px;right:0;height:1px;background:var(--line)}
.ev .tm{width:50px;flex:none;text-align:right;font-size:15px;line-height:20px;font-weight:600}
.ev .tm small{display:block;font-weight:400;color:var(--ink3);font-size:14px}
.ev .bar{width:4px;border-radius:2px;flex:none}
.ev .tx{flex:1;min-width:0}
.ev .tx b{display:block;font-size:16.5px;font-weight:600;line-height:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ev .tx span{display:flex;gap:5px;align-items:center;font-size:14px;color:var(--ink2);line-height:19px}
.ev .tx span.l{color:var(--ink3);font-size:13.5px}
.cal-tag{font-size:12.5px;color:var(--ink3);align-self:flex-start;padding-top:3px}
.blk{position:absolute;border-radius:8px;padding:4px 6px;font-size:12px;font-weight:600;line-height:15px;overflow:hidden;border-left:3px solid;background:color-mix(in srgb,var(--c) calc(var(--evA)*100%),var(--card))}
.blk small{display:block;font-weight:500;color:var(--ink2);font-size:11px}
.skel{background:linear-gradient(90deg,var(--fill),var(--fill2),var(--fill));border-radius:8px}
/* sheets */
.dim{position:absolute;inset:0;background:rgba(0,0,0,.28);z-index:70}
[data-theme=dark] .dim{background:rgba(0,0,0,.5)}
.sheet{position:absolute;left:0;right:0;bottom:0;z-index:75;border-radius:40px 40px 0 0;background:var(--sheet);backdrop-filter:blur(40px) saturate(180%);-webkit-backdrop-filter:blur(40px) saturate(180%);border:1px solid var(--glassb);border-bottom:0;box-shadow:0 -10px 40px rgba(0,0,0,.18)}
.sheet .group{background:var(--sheetcard)}.flat{background:transparent!important;box-shadow:none!important;border-radius:0!important;margin:0!important}.flat .ev{padding:13px 20px}.flat .ev+.ev::before{left:20px}.flat .li{padding-left:20px}.flat .li+.li::before{left:20px}.lh{padding:20px 20px 6px;font-size:14px;font-weight:500;color:var(--ink3)}
.grab{width:38px;height:5px;border-radius:3px;background:var(--ink3);opacity:.45;margin:8px auto 0}
.sheet-h{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 6px;height:64px}
.sheet-h h2{font-size:20px;font-weight:700;letter-spacing:.1px;position:absolute;left:0;right:0;text-align:center;pointer-events:none}
.menu{position:absolute;z-index:78;min-width:250px;border-radius:26px;padding:6px;background:var(--sheet);backdrop-filter:blur(40px) saturate(180%);-webkit-backdrop-filter:blur(40px) saturate(180%);border:1px solid var(--glassb);box-shadow:0 18px 50px rgba(0,0,0,.25)}
.menu .mi{display:flex;flex-direction:row-reverse;align-items:center;justify-content:flex-end;gap:14px;height:46px;padding:0 18px;font-size:17px;border-radius:20px}
.menu .mi.red{color:var(--red)}
.menu hr{border:0;height:1px;background:var(--line);margin:4px 14px}
/* keyboard */
.kb{position:absolute;left:0;right:0;bottom:0;height:300px;background:var(--kb);backdrop-filter:blur(30px);z-index:85;padding:10px 4px 0}
.kb .r{display:flex;justify-content:center;gap:6px;margin-bottom:12px}
.kb .k{height:43px;min-width:33px;border-radius:6px;background:var(--key);display:grid;place-items:center;font-size:22px;box-shadow:0 1px 0 rgba(0,0,0,.28);font-weight:400}
.kb .k.m{background:var(--key2);font-size:15px}
.badge{display:inline-grid;place-items:center;min-width:22px;height:22px;border-radius:11px;padding:0 7px;font-size:13px;font-weight:600;background:var(--fill);color:var(--ink2)}
.chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:15px;background:var(--fill);font-size:14px;font-weight:600;color:var(--ink)}
.hr{height:1px;background:var(--line)}
`;

export const statusBar = () => `<div class="status"><span>9:41</span><span class="r">
<svg width="19" height="12" viewBox="0 0 19 12" fill="currentColor"><rect x="0" y="8" width="3.2" height="4" rx="1"/><rect x="5" y="5.5" width="3.2" height="6.5" rx="1"/><rect x="10" y="3" width="3.2" height="9" rx="1"/><rect x="15" y="0" width="3.2" height="12" rx="1"/></svg>
<svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor"><path d="M8.5 2.3c2.3 0 4.4.9 6 2.4l1.1-1.2A10.4 10.4 0 0 0 8.5.6C5.7.6 3.2 1.7 1.4 3.5l1.1 1.2a8.7 8.7 0 0 1 6-2.4zm0 3.6c1.4 0 2.6.5 3.6 1.4l1.1-1.2a7 7 0 0 0-9.4 0l1.1 1.2c1-.9 2.2-1.4 3.6-1.4zm0 3.4c.6 0 1.1.2 1.5.6L8.5 11.6 7 9.9c.4-.4.9-.6 1.5-.6z"/></svg>
<svg width="28" height="13" viewBox="0 0 28 13" fill="none"><rect x=".5" y=".5" width="24" height="12" rx="3.8" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="21" height="9" rx="2.6" fill="currentColor"/><path d="M26 4.5v4c.8-.3 1.5-1.1 1.5-2s-.7-1.7-1.5-2z" fill="currentColor" opacity=".45"/></svg></span></div><div class="island"></div>`;

export const bottomBar = (opts = {}) => `<div class="bottom"><div class="search glass">${ic("search", 21)}<span>${opts.ph || "Search events"}</span></div><div class="fab">${ic(opts.icon || "plus", 24, 2)}</div></div>`;
export const topRow = (right, opts = {}) => `<div class="row"><div class="gbtn glass">${ic(opts.left || "menu", 22)}</div>${right || `<div style="display:flex;gap:10px;align-items:center">${opts.pill === null ? "" : `<div class="gpill glass" style="height:40px;padding:0 16px;font-weight:500">${opts.pill || "Today"}</div>`}<div class="avatar">CD</div></div>`}</div>`;
export const grabber = () => `<div class="grab"></div>`;

export function page(theme, inner, { status = true, home = true, bg } = {}) {
  return `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="scr"${bg ? ` style="background:${bg}"` : ""}>${inner}${status ? statusBar() : ""}${home ? '<div class="home-ind"></div>' : ""}</div></body></html>`;
}

// ---- sample data (generic, clearly sample) -----
const t = (h, m = 0) => h + m / 60;
export const fmt = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); const ap = hh >= 12 ? "PM" : "AM"; const h12 = ((hh + 11) % 12) + 1; return mm ? `${h12}:${String(mm).padStart(2, "0")} ${ap}` : `${h12} ${ap}`; };
export const fmtS = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); const h12 = ((hh + 11) % 12) + 1; return `${h12}:${String(mm).padStart(2, "0")}`; };
export const TODAY_EVENTS = [
  { s: t(9), e: t(9, 30), title: "Morning check-in", cal: "work", loc: "Video call" },
  { s: t(10), e: t(11), title: "Team planning", cal: "work", loc: "Meeting room 2" },
  { s: t(12, 30), e: t(13, 30), title: "Lunch", cal: "personal", loc: "" },
  { s: t(14), e: t(15, 30), title: "Focus time", cal: "projects", loc: "" },
  { s: t(17, 30), e: t(18, 30), title: "Workout", cal: "personal", loc: "Gym" },
  { s: t(19), e: t(20, 30), title: "Family dinner", cal: "family", loc: "Home" }
];
export const evRow = (e, o = {}) => {
  const c = CAL[e.cal].c;
  return `<div class="ev">${o.select ? `<div class="cchk ${o.sel ? "" : "off"}" style="background:var(--ink);color:var(--on-island);align-self:center;margin-right:-2px">${o.sel ? ic("check", 15, 3) : ""}</div>` : ""}
<div class="tm">${e.allDay ? "all-day" : fmtS(e.s)}<small>${e.allDay ? "" : fmtS(e.e)}</small></div><div class="bar" style="background:${c}"></div>
<div class="tx"><b>${e.title}</b><span>${e.allDay ? "All day" : fmt(e.s) + " – " + fmt(e.e)}</span>${e.loc ? `<span class="l">${ic("pin", 13, 2)}${e.loc}</span>` : ""}</div>${o.tag === false ? "" : `<div class="cal-tag">${CAL[e.cal].name}</div>`}</div>`;
};
export const calDot = (k) => `<span class="dot" style="background:${CAL[k].c}"></span>`;
export const iconTile = (n) => `<div class="tile">${ic(n, 24, 1.6)}</div>`;
export const sw = (on) => `<div class="sw ${on ? "on" : ""}"></div>`;
export const li = (title, { icon, value, chev = true, sub, toggle, danger, dot } = {}) => `<div class="li">${icon ? iconTile(icon) : ""}${dot ? calDot(dot) : ""}<div class="t"><b${danger ? ' style="color:var(--red)"' : ""}>${title}</b>${sub ? `<small>${sub}</small>` : ""}</div>${value !== undefined ? `<div class="v">${value}</div>` : ""}${toggle !== undefined ? sw(toggle) : ""}${chev && toggle === undefined ? `<span class="ch">${ic("chevR", 16, 2.2)}</span>` : ""}</div>`;

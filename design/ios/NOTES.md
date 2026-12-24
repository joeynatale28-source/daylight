# Daylight iPhone: screen mockups (no app code)

42 screens (v2: week titles readable, scrollable month pills with fade + chevron, compact event-detail map), each in `Light/` and `Dark/` (1179x2556 PNG, iPhone, 9:41). `Overview-Light.png` and `Overview-Dark.png` show them all at once. Same sample data in both themes. All people, events and addresses are generic placeholders.

**How they were made:** HTML/CSS rendered with Chromium, using the Letter iPhone screens you sent as the visual standard. They are not native SwiftUI captures. SF Pro isn't available in this environment, so Inter stands in. Liquid Glass is approximated with backdrop blur. The real iOS 26 material will look a little different, so treat these as layout, spacing and hierarchy references.

## Navigation model (mirrors Letter)
- No tab bar. The calendar home is the main screen.
- Top: a glass hamburger circle on the left (opens the Calendars sheet). On the right, a glass pill (Today on calendar screens, Select on lists) and a plain initials avatar, which opens the Account sheet.
- Bottom: a glass search pill plus a glass round "+" island that creates a new event, or a new task on Tasks.
- Large titles with a small subtitle line, collapsing on scroll. Content scrolls under the glass.
- The Month/Week/Day/Agenda switcher lives only in Settings → Calendar → Default view. Week, Day and Agenda are shown as screens but have no switcher in the main UI. The "Today" pill is the only in-screen navigation.
- Settings = the Account sheet. The profile card and groups push to tall sheet pages with a glass back circle and a centered title, like Letter.

## Screens
01 welcome, email/passkey sign-in · 02 month home, day long-press · 03 week · 04 day (free gaps) · 05 agenda, swipe actions, context menu · 06 event detail · 07 new event, date picker, Shelf picker · 08 search (recents, results, none) · 09 Calendars sheet, long-press menu · 10 tasks, swipe, new, detail, long-press · 11 select/bulk · 12 account sheet (collapsed and expanded), profile, accounts, calendar, notifications, appearance, AI Access, About & Data · 13 event-reminder and daily-summary notifications · 15 empty day, loading skeleton, offline, load error, empty tasks, empty agenda, no calendars.

## Where I differ from Letter, and why
- **Event rows** are flat rows with a time column and a color bar, instead of Letter's avatar rows. Calendar colors carry identity. The UI itself stays black, white and grey.
- **Calendars sheet:** a color dot with a trailing ✓ shows visible calendars, and hidden ones are dimmed with no ✓. This follows Letter's Mailboxes sheet instead of toggles.
- **Selection** uses ink-filled checks. Letter's are blue.
- **Welcome** lists Google and Email only. The passkey button is on the email sign-in screen. There is no Apple sign-in and no sign-up.
- **Dark mode** is the normal dark grey (#121212), not Letter's earlier true black.
- **Switches** are green, like Letter's.
- **Now-line** is red, following calendar convention.

## Skipped
- **#14 Widgets:** you said no widgets for Daylight iOS, and the brief says to include them only if you confirm. Say the word and I'll add them.

## Open questions for Joey
1. Widgets: confirm yes or no.
2. Hamburger sheet "views": I left views out of the sheet because they are Settings-only. Is that right?
3. Event and task rows currently have swipe actions for Move, Duplicate and Delete, and for Done, Flag and Delete. OK, or should "Done" lead on the left?
4. The Appearance footnote says "The same look follows you to Letter and Shelf." That requires real shared theme and accent sync. The web apps don't do it yet, so we should build it before shipping the line.
5. Selection color: ink (as drawn) or blue like Letter?
6. Attendees and invitations are shown on the event detail. Do you want invitations at all, given the "no send" default for Muse?

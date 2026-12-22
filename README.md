# daylight.

Daylight is a single-page calendar with Month, Week, Day, Agenda and Tasks views, custom calendars, settings, and a built-in US Holidays calendar.

## Site layout (one site, one repo)

| URL | Source |
|---|---|
| `/` | `index.html` + `site/landing.css` + `site/landing.js`: the landing page |
| `/login`, `/sign-up` | `login/index.html`, `sign-up/index.html`: the sign-in and create-account screens |
| `/dashboard` | `dashboard/index.html`: the calendar app |
| `/oauth/consent` | handled by `404.html`, which hands it to `/dashboard/?oauth_consent=1&...` |
| any other path | `404.html`: the branded not-found page |

`dashboard/` holds all app code: `app.js` and `app.css` (the main app), `boot.js` and `shell.js` (first paint), `route.js` (which page this is and where to go next), and the `daylight-*.js` modules. `/login` and `/sign-up` load the same `app.js`, `app.css` and the auth modules from `dashboard/`, so the sign-in screen is exactly the app's. A signed-out visitor on `/dashboard` goes to `/login`; a signed-in visitor on `/login` or `/sign-up` goes to `/dashboard`. Shared images live in `assets/`. All paths are relative, so the site works under the GitHub Pages project path (`/daylight/`) and on a domain root alike. `DESIGN.md` records the design system.

- `daylight-calendar-ui-preview.html`: archived original UI preview (demo-only, **not** the live authenticated application).

Serve over HTTPS (or localhost). Do **not** use `file://`, which cannot be trusted for password reset redirects. The Supabase JavaScript client is loaded from a pinned CDN version. There is no build step; the deploy workflow only substitutes the build id.

## Supabase configuration

Supabase project: **main** (`pqnhcxtbaadzchtfufit`).

The new application uses Supabase email/password authentication through `auth.signInWithPassword()`. Sessions refresh and persist in the browser. No sign-up page is exposed; create/enable accounts via **Supabase Dashboard → Authentication → Users**. Supabase's `workspace_snapshots` table stores each signed-in user's complete UI data as JSONB, keyed to the account's `auth.uid()`. Existing snapshots are read and carried forward without deleting the legacy rows or any other app tables.

The existing RLS owner policy protects `workspace_snapshots`. The browser receives only the **publishable** API key. Never place a Supabase secret key, service-role key, admin credentials, or an OAuth client secret into this repository.

To use password-reset emails:\n1. In Supabase → Authentication → URL Configuration, set the Site URL to `https://joeynatale28-source.github.io/daylight/`.\n2. Add the exact same URL to the Redirect URLs allowlist. Add any local development URLs separately as needed.\n3. Configure an SMTP provider for reliable production email delivery (Supabase default emails are rate-limited).\n4. If accounts are owner-invited only, disable public sign-ups in Supabase Auth providers/settings.\n5. Consider enabling leaked-password protection (the security advisor currently warns that it is disabled).\n\n## Data behavior

- On sign-in, the app reads the authenticated user's existing workspace before showing events or tasks.
- Calendar and task changes, edits and settings save to Supabase after a short debounce.
- Each save uses an incrementing `revision` and a conditional update, so cross-device conflicts don't silently overwrite newer cloud data. Reload to review conflicts.
- The initial sample UI events/tasks are cleared before the cloud workspace loads. A new account starts with empty events/tasks and default calendars.
- A failed cloud read leaves the calendar locked instead of showing unrelated local/demo data.
- A deleted calendar or task is persisted in the workspace JSON, not propagated to the separate legacy `dl_*` table set.
- The legacy demo-reset control is disabled for cloud accounts to protect saved data.

**Caution:** This is snapshot-based synchronization, not a collaborative event-by-event sync engine. Large accounts and simultaneous multi-device edits will eventually warrant normalized Supabase tables and row-level mutations. Existing `dl_*` tables remain untouched.

## GitHub Pages deployment\n\nThe intended production site is `https://joeynatale28-source.github.io/daylight/`. The `.github/workflows/deploy-pages.yml` workflow publishes `index.html`, `daylight-cloud.js`, `daylight-settings.js`, `daylight-integrations.js`, `daylight-places.js`, and `daylight-places.css` when `main` changes, or when run manually from GitHub Actions.\n\n**One-time repository setup:** GitHub → `daylight` → Settings → Pages → under Build and deployment, choose **GitHub Actions** as the Source. The workflow cannot turn Pages on using the default `GITHUB_TOKEN`. For a private repository, GitHub Pro or another eligible GitHub plan is required; on GitHub Free, this repository would need to be made public before GitHub Pages is available. Published Pages sites are publicly accessible even when the underlying repository is private.\n\nAfter enabling Pages, run the `Deploy Daylight to GitHub Pages` workflow from the Actions tab if the initial push did not trigger a run. Check the Actions run and the Pages Settings page to confirm it is published; do not consider it live until those checks pass.\n\nFor local development:\n\n```sh\npython3 -m http.server 8000\n```\n\nOpen `http://localhost:8000/`. Password-reset redirects for localhost must be separately allowlisted in Supabase.\n\n## Manual verification checklist\n\n1. Sign in with an **existing confirmed** Supabase Auth account, and verify a wrong password fails.\n2. Create an event and a task, wait for the save debounce, reload, and verify both return. Saving is deliberately silent.\n3. Sign out and verify the app disappears. Sign in again and verify the saved content returns.\n4. Check with a separate account that another user’s events do not appear.\n5. Request a password reset, follow the email link back to the Pages URL, update the password, then sign in.\n6. Open two browser sessions, edit the same data concurrently, and verify a sync conflict is surfaced rather than silently overwriting another edit.\n
## Next step — iCal sharing, subscriptions, import/export, and MCP

This functionality is integrated into the live app. The existing single-file UI is preserved in index.html, with additive modules for authenticated backend integrations and HERE Autosuggest location autocomplete.

### iCal share feeds
Own-calendar menu → Share calendar uses the deployed ical-feed Edge Function.
It creates a 40-byte random URL-safe token, stores only SHA-256 and an
eight-character prefix in Supabase, and reveals the full HTTPS/webcal URLs
once. Reset revokes the old URL; disable makes the feed unavailable. The
US Holidays built-in calendar has no sharing controls. The serializer is
ical-generator. Timed events use UTC timestamps; all-day events use DATE
ranges with an exclusive end. ETag and Last-Modified support conditional
downloads. Source data currently comes from the user's revisioned
workspace_snapshots JSONB, NOT from the separate empty normalized tables.

### Subscriptions and imports
Settings → Data & sync adds external HTTPS or webcal subscriptions via the
deployed ical-subscribe function and ical.js. Parsed occurrences are stored
as subscriptions.cached_events JSONB and presented only as read-only UI
events. Errors preserve the last good cached copy; manual refreshes within
three hours use the existing cache. An automatic periodic refresh worker is not configured; manual Refresh now bypasses the normal three-hour cache window.

The deployed ical-import Edge Function authenticates the owner, validates
an ICS file, deduplicates by UID + recurrence ID, and performs a revision
checked workspace write. The UI reloads after import to avoid overwriting
the new revision. .ics export uses the same serializer as sharing.

### MCP
Settings → AI access creates/revokes scoped 32-byte random MCP tokens; only
their SHA-256 digests are stored. Tokens are shown once. The separate Node
MCP package uses the official @modelcontextprotocol/sdk over stateless
Streamable HTTP and requires the bearer token for every request. Every tool
reads only the token's owning workspace. The delete_event tool requires a
write-scoped token **and** mcp_allow_delete=true. Atomic deletion and audit
are implemented by a service-role-only Postgres function.

The Node service is NOT yet deployed to a public HTTPS URL. Use a Node
hosting environment such as Render or Fly.io behind TLS, not GitHub Pages.

Run locally from the mcp/ directory:

    npm install
    export SUPABASE_URL=YOUR_PROJECT_URL
    export SUPABASE_SERVICE_ROLE_KEY=YOUR_PRIVATE_KEY
    npm run typecheck
    npm run start

The service listens on http://localhost:8787/mcp by default.
For client tests set DAYLIGHT_MCP_PUBLIC_URL, SMOKE_USER_ID and
SMOKE_CALENDAR_ID (use a disposable calendar), then run npm run smoke.
Set optional SMOKE_SECOND_USER_ID for the cross-account isolation test.
The smoke script makes disposable tokens and exercises real MCP SDK
client connectivity, write and read scopes, task edits, account-wide
deletion denial, audit logging and token revocation.

The AI access UI currently lists the pre-existing Supabase daylight-mcp Edge Function URL while the new Node server has no deployed HTTPS URL. The older endpoint accepts manually created tokens and implements the documented read/write tools; the separate Node implementation is not live. Update the configuration snippet when Node hosting is set up.

### Remaining verification / phase 2
Before merge, verify imported events, timezone conversions, DST transitions,
multi-day ranges, RRULE/EXDATE/RECURRENCE-ID moved instances, repeated
imports, public-feed subscriptions, Apple and Google Calendar subscriptions,
calendar visibility animations and reduced motion in a browser, and a real
MCP Inspector connection. These cannot be claimed as completed merely from
a successful database migration.

The UI still uses a basic native repeat field and cannot natively edit all
complex imported recurrence exceptions; future work should add a shared
RFC5545 recurrence model, extract shared UI/MCP validation, run regression
tests, and migrate snapshots to normalized Postgres event rows when safe.

## November 2026 UI completion

**The visual design is unchanged.** In the sidebar, the Subscribe and share
calendars section shows read-only subscription rows with source host,
last-update date, status and a management menu. Its + button opens
Settings → Data & sync. Add a URL to preview the calendar name and number
of events before choosing a color and saving. Subscription menus offer
Refresh now, Rename, Change color and Unsubscribe with confirmation.

On an owned calendar, **Share…** generates a private, read-only iCal feed.
The full HTTPS and webcal links appear **once**, immediately after enabling
or resetting. The reopened dialog displays only the token prefix and explains
why the original link cannot be recovered. Reset and Disable require
confirmation. The calendar menu offers **Export .ics**; an owned event's menu
also exports that event alone. Import results are shown after the workspace
reload as **X added, Y updated, Z skipped**.

**Settings → AI access** has a copyable MCP URL and configuration, token
name/read-write scope switches, a one-time token reveal dialog, a revocable
token list, a delete-permission confirmation switch and an audit history.
Only SHA-256 token hashes are stored. The audit panel includes both the
original deployed Edge Function's audit table and the standalone Node
implementation's audit table. If you lose a token, revoke and replace it.
Deletion remains disabled by default even when a token has write permission.

### Location autocomplete — HERE Autosuggest

Event creation and editing uses the authenticated `places` Supabase Edge Function as a server-side proxy to HERE Geocoding and Search Autosuggest. The browser calls only Supabase; the HERE API key is read from the server-only `HERE_API_KEY` secret and is never placed in client code, repository files, or logs.

The function requests the HERE Autosuggest endpoint with the user's query, United States country filter, six-result limit, and English language. A validated optional position bias is passed as HERE's `at` parameter. Only results carrying a HERE `address.label` are returned. The UI uses HERE's title or returned house-number/street for its primary line, and only returned city, state, and postal code for its secondary line. The full saved location is HERE's address label; coordinates come from HERE's position. No address parts are fabricated.

The dropdown uses Daylight's monochrome Inter design, drawn pin icons, keyboard and pointer selection, a loading shimmer, a 250 ms debounce, stale-request cancellation, and `© HERE` attribution. The same shared event form powers both new-event and edit-event dialogs. If `HERE_API_KEY` is not configured, the dropdown quietly says “Address search isn't set up yet” and free-text locations continue to work.

Configure the secret in Supabase Dashboard → Edge Functions → Secrets → Add new secret:
- Name: `HERE_API_KEY`
- Value: your HERE API key

The cloud snapshot continues to save `placeId`, `locationLat` and `locationLng` (the provider-specific place ID is left null). iCal feeds and exports retain `LOCATION` and `GEO` support for resolved coordinates.

### UI and testing

The Documentation menu link and persistent `Saved to cloud` pill are
removed; cloud persistence remains active. Overlays share a quick ease-out
motion, respect browser reduced-motion and Daylight's Reduce Motion setting,
and do not delay the next interaction.

GitHub Actions checks the HTML's embedded JavaScript, module syntax,
MCP TypeScript types, scripted mouse/keyboard location selection,
free-text fallback, absence of address-search secrets in client code,
and a no-JWT `places` request returning HTTP 401.

Live sign-in tests, Apple/Google iCalendar clients, MCP Inspector,
two-user account isolation, and screenshot evidence for authenticated
settings in both themes require separate test accounts and were not
established by these automated checks. Do not claim those tests passed.

## November 4 UI and OAuth update

The live application is static HTML/JavaScript, not React. The updated sidebar has
full wrapped subscription names, a direct Subscribe-by-URL dialog, and the
new owned-calendar dialog. Calendar color pickers now offer 24 rainbow presets,
neutral swatches, a custom saturation/brightness square, hue slider and validated
hex entry, with reusable custom colors. The selected color is stored in the owned
calendar snapshot or as a subscribed calendar's Daylight-side override. The
`ical-subscribe` Edge Function implements authenticated preview, update,
forced refresh, and custom color persistence.

Month view uses continuous per-week span bars for multi-day events, with
shared highlighting across each span. Day/Week view anchors to current time or
earliest earlier event; clicking empty month days or Day/Week slots creates an
event on the selected date/time. Settings exposes its Save/Discard bar as soon
as the current transaction differs from the saved snapshot.

### OAuth MCP setup (production configuration required)

**The code and database migrations do not themselves enable the hosted
Supabase Auth OAuth server.** Open the Daylight Supabase Dashboard:
1. Authentication -> JWT Signing Keys: migrate/rotate to an asymmetric ES256
   or RS256 signing key, maintaining existing session compatibility.
2. Authentication -> OAuth Server: enable it, allow dynamic client
   registration, and set Authorization Path to `/oauth/consent`.
3. Authentication -> URL Configuration: set Site URL to
   `https://joeynatale28-source.github.io/daylight/` and allow that redirect.
   GitHub Pages' `404.html` routes direct navigation to
   `/daylight/oauth/consent?authorization_id=...` back into the app, retaining
   the authorization ID in the URL query. Confirm the final consent URL in
   the browser before connecting clients.
4. Use `https://pqnhcxtbaadzchtfufit.supabase.co/functions/v1/mcp` as
   the ChatGPT/Claude OAuth MCP server URL. The OAuth resource endpoint is
   on the Supabase project origin (no custom-domain proxy).
5. For developer tokens, keep using the legacy endpoint
   `https://pqnhcxtbaadzchtfufit.supabase.co/functions/v1/mcp`.

The new OAuth endpoint uses `withOAuthProtectedResource()` and
`withSupabase({auth:'user'})`. The user-scoped client calls a constrained
`mcp_workspace_tool` Postgres RPC, which checks the JWT's user and OAuth
`client_id`, checks an active `mcp_grants` row on every call, enforces
read/write/delete separately, and performs a revision-checked workspace mutation.
Direct OAuth access to `workspace_snapshots` stays blocked by its restrictive
RLS policy; `mcp_grants` allows OAuth client reads but forbids an OAuth token
from escalating its own permissions. The RPC is a privileged, narrowly scoped
security boundary and must remain reviewed before adding new tools. Audit
events are written to `mcp_workspace_audit`.

The OAuth consent UI runs at `/oauth/consent` (with the Pages routing
fallback) and saves the three checked permissions before approving through
Supabase Auth. Connected apps are managed in Settings -> AI access.

Daylight, Shelf and Letter share this Supabase project, and Supabase allows one
consent address per project, so every app's requests arrive at Daylight's
`/oauth/consent`. `404.html` asks `mcp_consent_app` (`supabase/sql/20261222_mcp_consent_app.sql`)
which MCP server the request names and forwards it before drawing anything:
`shelf-mcp` to drive.joeynatale.com, `mail-mcp` to mail.joeynatale.com, `mcp` to
the dashboard here. A new app on this project needs a line in that function, in
`404.html` and in `daylight-oauth.js`.
The old static header tokens remain available only as local developer tokens.

**Testing limits:** A successful Edge Function deployment does not establish
that the hosted OAuth Server/JWKS/dynamic registration settings are enabled,
that ChatGPT or Claude can connect, or that the flow has been tested with a
real signed-in account. Those require an authorized manual connection test.

## November 4: Calendar polish and MCP discovery verification

The deployed interface remains the original **self-contained HTML + JavaScript**
with Supabase Auth/Postgres. It is not a React bundle, despite the wording of
the upstream feature brief.

* Sidebar subscription names wrap; source/last-update subtitles moved into
  **Manage subscription**, including a daylight-side color override.
* My calendars and Subscriptions each create from the sidebar; subscriptions
  normalize `webcal://`, preview metadata, validate URLs inline, and retain
  cached events on failed refreshes.
* Owned and subscribed calendars use the shared rainbow/neutral/custom color
  picker, including validated hex values and local custom-color history.
* The month grid has six equal rows; Month/Week multi-day bars use one title
  per span; timed multi-day events appear in the Week all-day lane.
* Agenda shows the calendar and an optional second-line location.
* Day/Week scrolls to the current or first relevant earlier event, or the
  chosen workday start for other dates. Empty slots open New event.
* Signed-in warm startups render the previous locally cached snapshot before
  the revisioned cloud read completes. Subscription refreshes run concurrently
  with a per-feed timeout and last-good fallback. No network-derived values
  are cached or exposed across user IDs.
* Settings has Time zone exclusively in General, Week start in Calendar, and
  Reduce motion in Appearance. Existing notification controls remain under
  Notifications; the legacy base design did not contain the alleged duplicate
  Show task notifications switch. The Save/Discard bar appears upon changes.
* AI access features ChatGPT as the main connection. The consent dialog has
  per-client read/write/delete permissions; older developer-token support
  remains under Advanced.

### MCP: two protocol generations

The OAuth Edge Function now uses Supabase's OAuth protected resource middleware
and user-scoped Supabase client, a stateless JSON-RPC dispatcher in
`supabase/functions/mcp/protocol.js`, and a separately permission-gated
workspace RPC. It supports the older `initialize` / `notifications/initialized`
/ `tools/list` and 2026-07-28 `server/discover` / `tools/list` paths. Prior
Edge Function logs showed ChatGPT sending `server/discover` with
`mcp-protocol-version: 2026-07-28`, while the old SDK path returned a
body-parse error. The new handler reads the request once and responds with
JSON-RPC in a request-scoped manner.

`verify_jwt=false` is deployed for the `mcp` Edge Function (middleware
validates OAuth tokens). The legacy `daylight-mcp` token endpoint is unchanged.
Security reviews must retain the `mcp_grants` checks and restricted workspace
RPC. A bug with the SQL function's `payload` variable was corrected in
`supabase/sql/20261104_mcp_oauth_scoped_workspace_rpc_fixed.sql`.

### Verification limits

GitHub Actions runs `node --test tests/mcp-protocol.test.mjs` for protocol
discovery, schema and permission regression, plus Chromium visual UI checks
with seven **synthetic** calendar fixtures and screenshots in both themes.
A temporary permission grant and calendar mutation were also executed in a
rolled-back PostgreSQL subtransaction; the follow-up query confirmed no grant
remained. These are **not** substitutes for authenticating ChatGPT, Claude
and Cursor into the real account. A fresh user-authorized end-to-end OAuth
login and actual ChatGPT action enumeration are still required before claiming
the original "action discovery failed" banner is fully resolved.

The user account and private events were not transferred into test screenshots.
Real cold/warm network-load benchmarks against the prior deployed version
have not been captured; synthetic render timings are printed by the browser
test, and cannot be passed off as live per-user latency.

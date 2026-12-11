# HomeHub development status

**Release:** 2.1.0 · **Date:** December 11, 2026 (America/Chicago)

The application implementation, production build, browser verification and documentation are complete. **Live application: [homehub-tan-seven.vercel.app](https://homehub-tan-seven.vercel.app)**. Deployed to the existing Vercel Hobby account on December 11, 2026 and verified without authentication. Release packaging uses `npm run package` to create a ZIP from the clean committed source, with a SHA-256 checksum and commit receipt in `dist/`.

## Production deployment

- Project: `homehub`, existing `vedantcars2004s-projects` account. Deployment `dpl_67CjuVNr7wcoQigHHaerd71g4TfA` is **READY**; application source commit `e8742b5`.
- Fixed Vercel's build-directory detection while preserving separate local production output. Deployment uploads exclude local environment files, browser caches, dependencies and ZIP archives.
- Vercel initially rejected the GitHub privacy email. The deployment commit uses the same owner's verified account email, confirmed against both authenticated services. No account/global Git settings, memberships or security controls were changed; no existing history was rewritten.
- Unauthenticated HTTPS checks: home, manifest, service worker, both icons, landscape image and API endpoints all **HTTP 200**. Live weather returned **seven forecast days**; BBC returned **20 stories**. Optional Apple sync and stocks correctly report unconfigured.
- Actual deployed origin passed **Chromium and WebKit** checks: hydrated clock, iPad landscape fit, saved reminder across offline reload, active service worker and **zero uncaught page errors**. No provider fixtures were used. Local verification receipt: `artifacts/deployment-verification.json`.
- Install on iPad: open the live URL in Safari → Share → Add to Home Screen. Physical-device validation and optional Apple/stock credentials remain the setup requirements below. Git-push deployment automation is not connected; deployment currently uses the authenticated CLI.

## Scheduled Apple sync update

The user chose to keep the PWA and accept scheduled iPad updates. Version 2.1 adds an optional one-way Calendar/Reminders snapshot connection using iPad Shortcuts automations, a private upload endpoint and encrypted free-tier Upstash storage. No native app, developer membership or always-on Mac is required. The connection is **not configured against actual Apple data yet**: it needs server credentials, a paired display and a verified Shortcut/automation on the physical iPad.

Implemented: separate write and display credentials, signed HTTP-only sliding sessions, origin checks, login attempt limits, bounded validation, AES-256-GCM storage encryption, atomic rejection of stale exports, seven-day storage expiry, low-bandwidth conditional polling, on-device cached snapshots, read-only Apple rows alongside local tasks/events, disconnect and remote snapshot deletion. See [docs/APPLE_SYNC.md](docs/APPLE_SYNC.md).

New tests cover the data contract, encryption, unauthorized reads/writes, pairing/session protection, body limits, stale exports, conditional 304 responses, read-only UI, snapshot replacement, polling, local-data preservation and disconnect persistence. Storage behavior uses an injected test adapter and browser data is mocked; no personal Apple records or live private-cloud credentials were accessed during development.

## Completed features

| Area               | Delivered                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dashboard          | iPad landscape bento layout, persistent widget sizes/order/visibility, paginated overflow, touch dragging and arrow controls, dock navigation                                                                                  |
| Clock & display    | Offline live clock, digital/analog, seconds, 12/24-hour, world clocks, full-screen clock, bedside colors, idle modes, safe-area layout, wake lock status                                                                       |
| Weather            | Live Open-Meteo, editable city/geolocation, units, current conditions, hourly/seven-day forecast, metrics, condition backgrounds, cached offline data and timestamps                                                           |
| Photos             | Private IndexedDB imports, resized images, Safari encoding/storage fallback, gallery, multi-delete, selected-photo viewing, slideshow/shuffle/crossfade, portrait fit/blur, wallpaper, full-screen overlays, storage estimates |
| Music              | Amazon Music launcher, validated playlist URLs, add/edit/delete shortcuts, optional artwork, immersive mode and Control Center guidance                                                                                        |
| Reminders          | Persistent create/edit/delete/complete/undo, due dates, priority, lists, Today/Upcoming/Completed views, counts and overdue indicators                                                                                         |
| Calendar           | Navigable month, selected date, local event CRUD, notes, event markers, upcoming events and dashboard summary                                                                                                                  |
| Alarms             | Encoded JSON Shortcuts bridge, configurable shortcut name, label/time/requested weekdays, local records, upcoming record display and setup instructions                                                                        |
| Timers & stopwatch | Multiple timestamp-based timers, presets/custom duration, pause/resume/reset, sound and completion banner, persistent stopwatch and laps                                                                                       |
| News               | Server-side BBC RSS, categories, publisher/time/thumbnail, rotating headline, original links, cached offline stories, configurable refresh                                                                                     |
| Markets            | Optional server-only Alpha Vantage key, ticker CRUD, end-of-day prices/changes/trading dates, provider caching/budget and honest unconfigured/error states                                                                     |
| Settings & privacy | Themes/night schedule/palettes, idle and photo controls, dimming, export/import, damaged-state recovery, preference reset, explicit delete-all confirmation                                                                    |
| PWA & operations   | Standalone manifest, offline shell/static assets, production-only service worker, update lifecycle, security headers, isolated production output, GitHub CI, release packaging script                                          |

Original `homehub-photos` records remain readable. Original settings, tasks, saved Amazon playlist and timer state migrate automatically. No private photos, user backups, API keys, credentials or browser runtime caches are included in source commits or ZIP packaging.

## Verification results

- `npm run build`: **passed**, Next.js 15.5.29 production build, no compilation warnings.
- `npm run typecheck`: **passed**, strict TypeScript plus unused-local/parameter checks.
- `npm run format:check`: **passed**.
- `git diff --check`: **passed**.
- `npm test -- --workers=4`: **76 passed**, Chromium and WebKit, 21.6 seconds in the final full run.
- `npm audit`: **0 vulnerabilities**. PostCSS is patched through a dependency override.
- Layouts verified at **1194 × 834**, **1024 × 768**, and **390 × 844**; default landscape dashboard has no document scrolling.
- Tests cover task/event/playlist CRUD, original-data migration, photo import/reload/deletion and unsupported files, timer suspension/reload/completion, stopwatch laps, Shortcuts URL encoding, settings/location/widget persistence, idle exit, offline shell reopening, API validation, backups, damaged-state recovery, confirmed deletion, six-week calendar clipping, dark-theme text colors, analog marker alignment and hydration across server/device time zones.
- Real integration smoke checks: weather **HTTP 200** with seven forecast days, Naperville city search **HTTP 200**, BBC headlines **HTTP 200** with 20 stories. Stock endpoint **HTTP 200** with `configured: false`, correctly showing setup guidance because no key is installed.
- Linux CI exposed both a test-startup race and server/device time-zone hydration differences. Tests now wait for the live clock; the application uses a stable loading shell until local preferences/time are ready. Chicago and Tokyo hydration regressions pass locally. The final Linux CI run is available in the repository Actions tab.
- Browser preview reported **no uncaught page errors**. Light/dark, music and settings screenshots are in `docs/screenshots/`; these use actual endpoint responses, not test fixtures.
- Deterministic browser tests intercept weather/news with clearly named fixtures. Service workers are blocked for those tests and explicitly enabled for separate offline tests.

## Repository milestones

- Preserved the repository's original history and public visibility; only `VedantCars2004/homehub` was modified.
- `829ec0f`: imported the existing local application and photo storage; pushed to `main`.
- `92d1719`: functional local-first application pages and iPad display modes; pushed to `main`.
- `4f16eb2`: Safari storage fixes, persistence recovery, production hardening, 46 passing browser checks, CI and ZIP tooling.
- `27abd64`: version 2.0 time-zone hydration fixes; all 50 checks passed on GitHub CI.
- Version 2.1 commits add the optional scheduled iPad Apple sync connection, tests and detailed private setup instructions. See `git log` for release hashes.
- Commits use the existing repository owner's identity; repository-local configuration retains the owner's GitHub noreply email. The deployment compatibility commit uses the same owner's verified Vercel account email. No global Git or account settings were changed, and no history was rewritten.

## External requirements and practical limitations

1. **Amazon Music:** its web playback API is a closed beta. Supported launch links are implemented; no pretend playback controls, now-playing metadata or unauthorized account access are included.
2. **Native Apple alarms:** install/configure the documented Shortcut on the iPad and verify a test in Apple Clock. HomeHub stores requests, cannot confirm native alarm state, and cannot delete or synchronize native alarms. Recurring weekdays must be configured in the Shortcut's native Create Alarm action where supported. Editing and resending a record may create another native alarm.
3. **Stocks:** install an optional `ALPHA_VANTAGE_API_KEY` on the server. Credentialed quote retrieval cannot be exercised without that key. The free integration supplies end-of-day data; historical charts and reliable market-open status are not supplied. Per-instance rate budgets are best-effort across serverless scaling.
4. **iPadOS:** desktop WebKit is tested. Physical-device standalone installation, Shortcuts prompts/action parsing, foreground audio permissions, sleep/wake behavior, wake lock and long-term storage retention still need device validation. Browser audio must not be used for critical wake-up alarms.
5. **Scheduled Apple updates:** configure the optional Upstash free-tier store and independent server secrets, pair the display, then create and verify the iPad Shortcut and Time of Day automations. No private-cloud account/resource was created during development. Actual iPad permissions, selected native fields and unattended execution remain device setup requirements. Apple controls background availability; scheduled snapshots are not instant or two-way sync. The local calendar/reminders work without this connection. ICS import, Google Calendar OAuth and cloud backups of local HomeHub records/photos are not included.
6. **Hosting:** deployed and publicly accessible at [homehub-tan-seven.vercel.app](https://homehub-tan-seven.vercel.app); it works independently of the Mac. Optional integration credentials are not installed. Local preview is also available at `http://127.0.0.1:3110` while the development session remains active.
7. **Data retention:** clearing Safari website data, uninstalling the PWA or browser storage eviction can remove local content. JSON backups omit photo files; retain originals in Photos. Visual dimming does not change physical device brightness.
8. **Brief:** the supplied document ended mid-sentence after section 21. PWA behavior follows the complete requirements elsewhere in the brief.

## Release deliverables

- Complete source and lockfile, `.env.example`, setup/installation/integration guidance in `README.md`.
- Reproducible Chromium/WebKit tests and GitHub Actions checks.
- Final visual captures in `docs/screenshots/` and local HTML test report in `playwright-report/`.
- `npm run package` generates `dist/HomeHub-2.1.0.zip`, `dist/HomeHub-2.1.0.zip.sha256` and `dist/RELEASE.json` from the clean release commit. Archives exclude dependencies, `.git`, caches and private local data.

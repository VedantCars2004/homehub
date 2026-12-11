# HomeHub

A personal, local-first smart display for an 11-inch iPad. Built with Next.js App Router, React, strict TypeScript, Lucide icons, IndexedDB and a production service worker. Core HomeHub needs no database account, home hub or Apple Developer membership. Optional scheduled Apple sync uses a private free-tier cloud store and an iPad Shortcut.

**Live application:** [homehub-tan-seven.vercel.app](https://homehub-tan-seven.vercel.app). On iPad, open this address in Safari and choose **Share → Add to Home Screen**.

## Run and verify

Node.js **20.9+** and npm are required (Node 22 recommended).

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For production (artifacts are isolated in `.next-production` from the development server):

```sh
npm run typecheck
npm run build
npm start
```

To run the browser suite, install its browser runtimes inside this workspace:

```sh
PLAYWRIGHT_BROWSERS_PATH=./artifacts/browsers npm run browsers:install
npm run build
npm test
```

Tests start an isolated production server on port **3100**. They cover Chromium and WebKit at 1194 × 834, plus phone overflow checks. External weather/news are intercepted with explicitly named test fixtures; the application itself contains no fabricated live data.

## What works

- **Home:** paginated bento dashboard, small/medium/large widgets, persistent visibility and order, touch handle dragging, desktop dragging and accessible arrow controls. The landscape layout fits one screen; extra widgets flow onto additional pages. News and markets are on page two by default.
- **Clock:** live digital/analog clock, 12/24-hour display, optional seconds, up to four IANA world-clock zones, date/greeting and full-screen clock.
- **Weather:** Open-Meteo current conditions, feels-like, humidity, wind, high/low, precipitation, sunrise/sunset, 24-hour and seven-day forecasts, city search, explicit opt-in geolocation, °F/°C, ten-minute refresh and timestamped offline cache. Forecast times use the weather location’s time zone.
- **Photos:** multi-file picker, browser-decoded JPEG/PNG/WebP and other supported images, sequential imports resized to a 2560px maximum edge, local IndexedDB storage, gallery, multi-delete, previous/next, crossfade, shuffle/sequential slideshow, portrait backdrop, photo wallpaper and full-screen frame with optional clock/date/weather. Import limit is 40 MB per file. Unsupported files are reported individually. No personal photos are uploaded.
- **Music:** Amazon Music launcher and named, editable playlist shortcuts, optional HTTPS cover artwork, immersive music mode. External artwork is fetched from its supplied host.
- **Reminders:** task creation/editing/deletion/completion/undo, due dates, priority, named lists, overdue indicators, Today/Upcoming/Completed filters, counts, quick-add, and confirmed clearing of completed reminders.
- **Calendar:** month navigation, today/selected-day highlighting, local event creation/editing/deletion, notes and upcoming events. Optional scheduled Apple snapshots appear read-only alongside local events. The browser never reads native Apple apps directly. ICS import and Google authentication are not included.
- **Timers:** multiple timestamp-based timers, six presets, custom durations, pause/resume/reset, persistent state, foreground sound and visual completion. Stopwatch supports persistent elapsed time, pause/resume and cumulative/split laps.
- **Alarms:** user-configured Shortcuts bridge with encoded JSON, labels, requested weekdays, local request records and next-record display. Native alarm state cannot be read or confirmed by a browser.
- **News:** BBC RSS headlines, source/publication time, thumbnails where supplied, six category choices, original-article links, rotating dashboard story, configurable refresh (minimum 15 minutes), and offline cache. Finance currently uses the BBC Business feed. Full articles are never reproduced.
- **Markets:** customizable watchlist and an optional Alpha Vantage integration for latest available end-of-day price, daily and percentage change, trading date, refresh and cache. No invented chart data or market-open status is shown.
- **Scheduled Apple updates:** an iPad Shortcuts automation can upload selected Calendar and Reminders snapshots to a private endpoint. No always-on Mac or native app is needed. Paired displays check every minute, cache validated data offline, show its actual timestamp, and distinguish read-only Apple items from local records. This is opt-in scheduled one-way sync, subject to iPadOS execution limits. See [the complete setup](docs/APPLE_SYNC.md).
- **Settings:** name/location, light/dark/system/scheduled theme, night schedule, color palettes, bedside colors, visual dimming, idle timeout, display mode, slideshows, wallpaper, widgets, Shortcuts setup, news, watchlist, wake lock status, JSON backup/restore, preference reset, and explicitly confirmed local-data deletion.
- **Display:** dashboard, photo frame, bedside (red/amber/white), large clock and immersive Amazon Music launcher. Idle defaults to five minutes and photo frame. Idle switching is restricted to the Home dashboard and pauses for input focus, dialogs, editing and photo import. Tap or Escape returns home.

## Deploy on Vercel

Import **VedantCars2004/homehub**, select Next.js and deploy. Default build command is `npm run build`; install with `npm ci`. No environment variables are needed for weather, news, photos, local tasks or native-alarm launch links. Optional Apple sync requires the private storage and secrets described below.

Local development and production use separate output directories, so an open development server cannot corrupt a production build. Vercel uses its standard `.next` directory. `.vercelignore` excludes local caches, release archives, dependencies and environment files from uploads. The live project is `homehub` in the existing `vedantcars2004s-projects` account; its production alias is linked above. Deployment currently uses the authenticated Vercel CLI; automatic deployments on Git pushes are not connected.

The server API routes need a Next.js server/serverless runtime; this is not a static-export application. Local user data is scoped to the browser profile and deployment origin. Moving to a new domain does not move your library; export records and retain original photos before switching.

### Optional stocks key

1. Obtain a personal free key at [Alpha Vantage](https://www.alphavantage.co/support/#api-key).
2. Copy `.env.example` to `.env.local` locally, or set `ALPHA_VANTAGE_API_KEY` in Vercel Environment Variables.
3. Redeploy/restart. Open Markets and refresh.

The key is read only by the server. Never use a `NEXT_PUBLIC_` variable or commit `.env.local`. The free tier currently allows 25 requests/day and normally supplies **end-of-day** quotes. HomeHub caches provider requests for 24 hours, checks from the browser every six hours, and uses a conservative per-instance daily budget. Serverless instance counters are best-effort, not a shared quota service; other applications using the same key also consume its allowance. Provider restrictions can change. Historical trend charts and reliable market session status are not available in this integration, so neither is fabricated. No key means a clear setup state instead of prices.

Sources: [quote endpoint documentation](https://www.alphavantage.co/documentation/#latestprice), [free-tier limits](https://www.alphavantage.co/support/#support).

## Optional scheduled Apple sync

Use [docs/APPLE_SYNC.md](docs/APPLE_SYNC.md) for the free-tier private storage setup, secret generation, display pairing and iPad Shortcut/automation instructions. All integration credentials stay server-side except the separate upload token in your private Shortcut; the display view code is used once to obtain a secure session cookie. Apple snapshots are encrypted before cloud storage and are not included in ordinary JSON backups. The iPad automation runs independently of the Mac.

Native access still requires granting Shortcuts permission on the iPad, and unattended execution must be verified there. HomeHub does not promise instant live sync, background execution while locked, or write-back into Apple apps.

## Install on iPad

1. Open the HTTPS deployment in **Safari**.
2. Tap **Share → Add to Home Screen**, then open the HomeHub icon.
3. Put the iPad in landscape on a charging stand. The manifest requests standalone landscape display; iPadOS ultimately controls orientation.
4. Enable **Keep display awake** in HomeHub Settings. Wake lock is best-effort and reacquires when the page becomes visible. Low Power Mode, device settings and Safari support may release or deny it. Adjust iPad Auto-Lock if needed.
5. Let the first online visit finish. The service worker saves the shell, landscape cover and production CSS/JS so the app can reopen offline. Live widgets retain their last successful data separately and label saved data. New data needs internet.

The service worker runs in production only. A new worker waits until older tabs close before taking over, avoiding mixed application versions. No camera or microphone permission is requested. Geolocation is requested only from its explicit settings button. Guided Access is optional and may prevent opening Music or Shortcuts.

## Apple Clock alarm Shortcut

Apple documents the [Shortcuts run URL and URL-encoded text input](https://support.apple.com/en-ie/guide/shortcuts/apd624386f42/ios). HomeHub uses:

```text
shortcuts://run-shortcut?name=ENCODED_NAME&input=text&text=ENCODED_JSON
```

The decoded JSON looks like:

```json
{ "time": "07:30", "label": "Good morning", "days": [1, 2, 3, 4, 5] }
```

`time` is local 24-hour `HH:mm`; `days` uses Sunday `0` through Saturday `6`. An empty array requests the next occurrence.

Create this Shortcut on the iPad:

1. Open **Shortcuts**, create a shortcut named **HomeHub Alarm**. A different name can be configured in HomeHub Settings.
2. Add **Get Dictionary from Input**, using **Shortcut Input**. Retain this dictionary as a variable if needed.
3. Add **Get Dictionary Value**, key `time`, from that dictionary.
4. Add **Text** containing `Today [time]` with the time variable, then **Get Dates from Input** using that Text. Select the parsed time as the alarm’s date/time. If your device locale does not recognize this text, use **Ask for Input → Time** with the supplied time visible and confirm it manually.
5. Retrieve dictionary key `label` from the original dictionary.
6. Add Clock’s **Create Alarm** action. Set **Time** to the parsed date, **Label** to the label variable.
7. For recurring alarms, configure **Repeat** weekdays directly in Create Alarm. HomeHub includes the requested days in the input for your workflow, but dynamic recurrence is not guaranteed across iPadOS versions. Inspect `days` or create separate named shortcuts with fixed repeat schedules.
8. Run a test from HomeHub with a time a few minutes ahead. Allow any prompts. **Open Apple Clock and verify the time, label, repeat days, enabled state and audible alert.** Some iPadOS versions change action names or date parsing. The URL transport is documented; this device-specific action workflow must be tested on your iPad.

Tapping **Open Shortcut** saves a _request record_ and opens Shortcuts; it may ask for permission or confirmation. A saved record is **not proof that an alarm was created**. HomeHub cannot read, synchronize, enable, delete or confirm native Clock alarms. Removing or editing a local record does not remove the original native alarm; sending an edit can create an additional alarm. Manage actual alarms in Apple Clock. Use native Clock, not browser audio, for critical wake-ups.

## Amazon Music

Amazon’s [Music authentication documentation](https://developer.amazon.com/docs/music/API_web_LWA.html) and [program overview](https://developer.amazon.com/docs/music/get_started_program-overview) identify its web playback APIs as a **closed beta** requiring approved access. HomeHub therefore uses supported HTTPS Amazon Music links. It has no fake play/pause buttons, account scraping or invented now-playing information.

Copy a playlist’s share link from Amazon Music, then add it on Music. Supported hosts include `music.amazon.com`, regional Amazon Music domains and `music.a2z.com`. Open your music, start playback in Amazon Music, then swipe down from the iPad’s top-right for Control Center playback controls and return to HomeHub. Whether a link opens the app or website depends on the installed app and iPadOS link handling.

## Storage, privacy and backups

- Photos stay in the original **`homehub-photos`** IndexedDB database. Imported images are resized locally and re-encoded to WebP (JPEG/PNG fallback on Safari) to limit memory and strip image metadata. An object URL is created for each stored image and revoked when replaced/unmounted. Imports process one at a time.
- Settings, tasks, events, playlist links, timers, stopwatch and alarm records use **`homehub-state-v2`** in localStorage. Original `hub-settings` (including a saved Amazon playlist), `hub-tasks`, and `hub-timer` values are migrated automatically; original photo records remain readable.
- Backups validate settings, URLs and records before replacing local state. Backup/restore includes local records **but not photos**. Never commit a personal backup or exported library.
- Photo storage requests persistence where the browser supports it, but retention is never guaranteed. **Clearing website data, uninstalling the PWA, changing browser profiles or storage eviction can remove all local content.** Keep original photos and regular record backups.
- Storage usage in Photos is an estimate for the deployment origin, including caches; it is not an exact photo-library size.
- Weather coordinates go to Open-Meteo via the server. BBC RSS is fetched server-side. Optional market symbols go to Alpha Vantage via the server. External article, artwork and Music links contact their respective hosts when opened/loaded.
- External content is rendered as React text; RSS HTML is not injected. Server endpoints use fixed upstream hosts, validated parameters and timeouts. HTTPS links are validated, API secrets remain on the server, and the app requests no microphone/camera access.
- Export a backup before resetting or deleting data. Preference reset preserves your local records and photos. Delete-all requires typing **DELETE** and does not touch native Apple apps.

### Time and background behavior

Clocks run from the device’s time without network access. Timers/stopwatch calculate from saved timestamps rather than decrementing a counter; suspended time is included after resuming. Alerts can sound only while the page is active and the browser allows its AudioContext. The screen shows completion when the app resumes, but **iPadOS background audio, lock-screen alarms and notifications are not guaranteed**. Visual dimming changes only the app’s appearance, not the physical screen brightness.

## Data sources and cover attribution

- [Open-Meteo weather](https://open-meteo.com/en/docs), [geocoding](https://open-meteo.com/en/docs/geocoding-api), [terms](https://open-meteo.com/en/terms): free personal, noncommercial service, subject to usage limits.
- [BBC RSS feeds](https://www.bbc.co.uk/news/10628494): publisher headlines and original links. Feed availability and terms remain the publisher’s responsibility.
- [Alpha Vantage](https://www.alphavantage.co/documentation/): optional server-only key, end-of-day free-tier quotes and provider rate limits.
- Bundled nonpersonal cover: [mountain lake photograph on Unsplash](https://images.unsplash.com/photo-1470770841072-f978cf4d019e). The empty-library card labels this as a cover, not one of your imported photos.

## Release and remaining device verification

See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for exact test results, release commits and genuine platform limitations. Browser WebKit verification is useful but does not replace testing standalone Safari on the physical iPad, particularly Shortcuts, audio permission, display wake lock and storage retention.

The repository preserves its existing history and visibility. Source ZIP packaging excludes `.git`, dependencies, caches, `.env` credentials, personal backups and test browser runtimes.

## Preview and package

The screenshots below show the actual application at iPad landscape size. Forecasts reflect the capture time; they are not current-weather promises.

![HomeHub light appearance](docs/screenshots/home-light.png)

[Dark appearance](docs/screenshots/home-dark.png) · [Music launcher](docs/screenshots/music.png) · [Settings](docs/screenshots/settings.png)

After committing your release changes, create a source archive:

```sh
npm run package
```

This writes `dist/HomeHub-2.1.0.zip`, a SHA-256 checksum, and `dist/RELEASE.json` with the exact source commit. It excludes dependencies, `.git`, caches and untracked local files. The archive contains a `homehub/` folder; run `npm ci`, then `npm run dev` after extraction.

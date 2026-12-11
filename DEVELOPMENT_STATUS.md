# HomeHub development status

## In progress
- Rebuilding the existing Next.js implementation into a complete local-first iPad PWA.
- Preserving the existing `homehub-photos` IndexedDB database and migrating original preferences/tasks/timer.
- Implementing dashboard, photo library/frame, tasks, calendar, clock, music, live data and settings.

## Completed milestones
- Inspected every original source, manifest, service worker and project configuration.
- Connected workspace to existing repository history; imported existing application in commit `829ec0f` and pushed to `main`.
- Verified Amazon Music playback API is a closed beta; supported playlist launch links will be used.
- Verified Apple's documented Shortcuts URL encoding and text input bridge.

## Known external requirements
- Amazon playback controls unavailable without restricted developer access.
- Stock integration requires an optional server-side Alpha Vantage API key; end-of-day data only on free tier.
- Physical iPad validation of Shortcuts, sleep/wake audio, installation and storage retention cannot be performed in a desktop browser.
- Supplied brief is truncated after the heading for section 21; PWA requirements are inferred from earlier sections.

## Verification and remaining work
Implementation, production build, browser tests, responsive/visual checks, security review, documentation, milestone commits and ZIP packaging are pending.

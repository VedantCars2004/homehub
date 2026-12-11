# HomeHub
Personal iPad landscape dashboard. Node.js 20+ recommended.

## Run locally
Open this folder in VS Code, run `npm install`, then `npm run dev`. Visit http://localhost:3000. Run `npm run build` to check production compilation.

## GitHub and Vercel
Create an empty private repository named homehub on GitHub. In this folder run `git init -b main`, `git add .`, `git commit -m "Initial HomeHub dashboard"`, `git remote add origin https://github.com/YOUR_USERNAME/homehub.git`, `git push -u origin main`. Or use GitHub CLI: `gh auth login`, then `gh repo create homehub --private --source=. --remote=origin --push` after committing. Import the repository in Vercel, select Next.js and deploy. No environment variables required.

## iPad
Open the HTTPS deployment in Safari, Share > Add to Home Screen. Set Auto-Lock to Never if available. Keep on a charging stand. Guided Access is optional but may prevent opening external apps or Shortcuts. Screen wake lock is best effort.

## Native alarms
In Apple Shortcuts create a shortcut named HomeHub Alarm. Configure it to receive text input, convert Shortcut Input (HH:mm) into a date/time using a Date action, then use the Clock Create Alarm action with that time. Test manually with 07:30 and grant permissions. The dashboard invokes this shortcut using its URL scheme; it does not read or confirm native alarms. Action names and parsing can vary by iPadOS version. Use native Clock for critical alarms. In-app timers only sound while the page is active and audio is allowed.

## Data and limitations
Weather uses Open-Meteo (personal noncommercial usage), default Naperville; change city in Settings. Photos are stored in IndexedDB and tasks/settings in localStorage; clearing website data removes them. Import JPEG/PNG or browser-supported formats. Amazon Music opens an external link; set your playlist URL in Settings. No playback metadata/control API. News, markets and external calendar are links, not live embedded feeds. Calendar is local month view. Widget visibility is supported, drag reordering is not. Offline service worker caches visited same-origin resources in production; first visit and weather require network. Offline behavior and iPad-specific integrations need device testing. No cloud sync.

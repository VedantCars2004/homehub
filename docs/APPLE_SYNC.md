# Scheduled Apple Calendar and Reminders updates

HomeHub can display selected native Apple Calendar events and Reminders using **an iPad Shortcuts automation and a private HTTPS endpoint**. The Mac can be off. No native app installation, paid Apple Developer membership or paid database plan is required.

This is **one-way, scheduled snapshot sync**. Apple controls automation execution, permissions and background availability. It is not continuous real-time sync and it does not promise a run while locked, suspended or offline. Editing an Apple item in HomeHub is deliberately disabled; make changes in Apple’s apps and let the next export refresh the display.

## How it works

1. Your iPad Shortcut reads only the native lists/calendars and date range you select.
2. It posts one complete JSON snapshot to your own HTTPS HomeHub deployment with an upload token.
3. HomeHub validates and encrypts the snapshot with AES-256-GCM before writing it to private Upstash Redis storage. A snapshot expires after seven days without a newer export.
4. Your paired PWA checks for updates every minute while visible and when it returns online/foreground. Unchanged snapshots use a tiny version check instead of downloading all records again.
5. Read-only Apple entries appear beside your separate local reminders/events. Repeated uploads replace the previous snapshot; they do not append duplicates. Older or identical exports cannot overwrite a newer one.

Calendar/reminder details travel over HTTPS through your own server and are encrypted before storage. Your server can decrypt them; this is **application encryption at rest, not end-to-end encryption**. Selected data is also cached in the paired browser’s localStorage to remain visible offline. Only pair a display/browser profile you trust.

## 1. Set up private storage

1. Create an Upstash account and choose **one Free Redis database**. Copy its REST URL and REST token from the database console.
2. Keep the Free plan selected. Upstash currently includes 250 MB and 500,000 monthly commands; adding payment information can change the plan. Do not choose a paid plan just for HomeHub. Check the provider’s current terms before creating the resource.
3. On your HomeHub server/deployment, set:

```dotenv
UPSTASH_REDIS_REST_URL=https://YOUR-DATABASE.upstash.io
UPSTASH_REDIS_REST_TOKEN=YOUR_PRIVATE_REST_TOKEN
APPLE_SYNC_UPLOAD_TOKEN=GENERATED_UPLOAD_TOKEN
APPLE_SYNC_VIEW_CODE=GENERATED_DISPLAY_PAIRING_CODE
APPLE_SYNC_SESSION_SECRET=GENERATED_ENCRYPTION_AND_SESSION_SECRET
APPLE_SYNC_NAMESPACE=homehub:apple:v1
```

Generate **three different random secrets** locally:

```sh
npm run apple-sync:setup
```

To save new secrets into the ignored `.env.local` while preserving unrelated values:

```sh
npm run apple-sync:setup -- --write
```

Do not run this repeatedly after pairing: rotating the session secret invalidates sessions and makes old encrypted snapshots unreadable. After rotation, clear the old snapshot and export fresh data. Never put these secrets in `NEXT_PUBLIC_` variables, a repository, a public Shortcut link, or screenshots. The Upstash token and session secret stay on the server. The upload token belongs only in your private Shortcut; the view code is entered into Settings and is not saved in localStorage or backups.

For Vercel, add the environment variables to the intended deployment and redeploy. Use a separate namespace/secrets for preview and production if they share storage. The HomeHub URL must be HTTPS. Keep the same deployment origin for pairing and display use; the secure session cookie is scoped to that origin.

## 2. Pair the iPad display

Open **HomeHub → Settings → Apple Calendar & Reminders**. Enter `APPLE_SYNC_VIEW_CODE` and tap **Pair display**. This sets an HTTP-only, SameSite=Strict session cookie. It renews while the display is active and expires after fourteen days without use. The upload token cannot be used as the view code.

A paired display initially says **Waiting for the first iPad automation export**. This means setup is incomplete; it is not evidence of native access. You must create and run the Shortcut next.

## 3. Create the iPad Shortcut

Create a Shortcut named **HomeHub Sync**. The steps below describe Apple’s standard actions; names/available fields may vary with iPadOS language/version. Keep the Shortcut private because it contains an upload token.

### Collect reminders

1. Add **Find Reminders**. Filter to the lists you want displayed. You can include both completed and incomplete reminders, or only incomplete ones if that is more useful. Limit results to 1,000 and choose a predictable sort order.
2. Add **Repeat with Each** reminder.
3. Within the repeat, add a **Dictionary** using these keys:

| Key         | Dictionary value/type                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| `title`     | Reminder Title, as Text                                                                                     |
| `completed` | Reminder Is Completed, as Boolean                                                                           |
| `due`       | Due Date formatted `yyyy-MM-dd`, or empty Text if none                                                      |
| `priority`  | `none`, `low`, `medium`, or `high`; alternatively Apple numeric priority `0`, `9`, `5`, or `1` respectively |
| `list`      | Reminder List name, as Text                                                                                 |

Use **Get Details of Reminders** for fields if they are not exposed directly as magic-variable details. Add an **If** for missing Due Date so an undated item produces an empty string. For priority, map the native numeric value using If actions, or use `none` if you do not want priority displayed.

4. Ensure the Dictionary is the last action in the repeat. Save **Repeat Results** as variable **HomeHub Reminders**. An explicit empty List should be used when no reminders match.

An `id` field is optional. If your iPad exposes a stable identifier you may include it as Text. Otherwise omit it: HomeHub generates positional identifiers and replaces the entire snapshot, so repeated imports still do not duplicate items. IDs must be unique inside each section when supplied.

### Collect calendar events

5. Add **Find Calendar Events**. Filter to selected calendars and an explicit range, for example from today through the next 90 days. Limit to 1,000 and sort by Start Date.
6. Add **Repeat with Each** event. Create a Dictionary:

| Key        | Dictionary value/type                                                     |
| ---------- | ------------------------------------------------------------------------- |
| `title`    | Event Title, as Text                                                      |
| `start`    | Start Date formatted ISO 8601 including `Z` or an offset such as `-06:00` |
| `end`      | End Date formatted ISO 8601 including its offset                          |
| `calendar` | Calendar name, as Text                                                    |
| `allDay`   | Is All Day, as Boolean (optional; defaults to false)                      |
| `notes`    | Event Notes, as Text (optional; omit if you do not need notes)            |

Use **Get Details of Calendar Events** and **Format Date → ISO 8601** as needed. Do not use a locale-specific date such as `12/11/26` or omit the time-zone offset. Notes are limited to 1,000 characters; omit or truncate long notes before building the export. Use an empty Text value if Notes is missing. An `id` is optional as described above; recurring occurrences need distinct IDs if you supply them.

7. Save the event **Repeat Results** as variable **HomeHub Events**, or an explicit empty List if there are no matches.

### Build and upload the snapshot

8. Add **Current Date → Format Date → ISO 8601** and save it as **Export Time**. The timestamp must reflect when the snapshot was generated. Keep automatic date/time enabled on the iPad.
9. Add a root **Dictionary**:

| Key          | Type/value                   |
| ------------ | ---------------------------- |
| `version`    | Number `1`                   |
| `device`     | Text such as `Kitchen iPad`  |
| `exportedAt` | Export Time as ISO 8601 Text |
| `reminders`  | HomeHub Reminders List       |
| `events`     | HomeHub Events List          |

Both arrays are required by the upload endpoint. `[]` means that section is intentionally empty, so it clears the previous imported section. This never clears local HomeHub items or changes native Apple data.

10. Convert the root Dictionary to JSON text using **Get Text from Input**. Do not construct JSON by concatenating titles into a Text template: native titles can contain quotes or newlines, and dictionary serialization handles escaping safely.
11. Add **Get Contents of URL**:

- URL: `https://YOUR-HOMEHUB-HOST/api/apple-sync`
- Method: **POST**
- Headers: `Authorization` = `Bearer YOUR_APPLE_SYNC_UPLOAD_TOKEN`
- Headers: `Content-Type` = `application/json`
- Request Body: **File**, using the serialized JSON Text as the content. If needed, use **Set Name** on the JSON text to create an in-memory `homehub-apple.json` file, then select that result. Do not upload the literal name of a variable.

The endpoint accepts a UTF-8 JSON body, not a multipart form or a JSON string containing escaped JSON. If your Shortcuts version supports setting the root JSON dictionary directly as Request Body → JSON, that also works. Verify the response before scheduling.

12. Inspect the response with **Quick Look** during setup. A successful response contains `ok: true`, `receivedAt`, and counts. Remove Quick Look/Show Result before enabling unattended automations so a result dialog does not interrupt your display.
13. Run the Shortcut once. Approve Calendar, Reminders and network permissions for the actions. Verify that the exact selected titles, counts and last-update timestamp appear in HomeHub. If the device asks again, review the Shortcut’s Privacy settings. **The workflow must be checked on your physical iPad; browser tests cannot verify Apple action configuration or permissions.**

## 4. Schedule it on the iPad

In **Shortcuts → Automation**, create a **Time of Day** automation, choose Daily, and run the **HomeHub Sync** shortcut. Choose **Run Immediately** or turn off **Ask Before Running**, depending on your iPadOS version. Repeat for each time you want an export.

Examples:

- Light schedule: 8 AM, noon, 4 PM and 8 PM.
- Hourly display: create individual Time of Day automations for the hours you need.
- Optional extra triggers: opening Calendar or Reminders, connecting the charger, or reconnecting Wi-Fi.

A Time of Day trigger is configured for a specific time; do not use a long **Repeat → Wait** loop as a substitute for a reliable scheduler. Automations are personal to the device and may need to be set up again when changing devices. iPadOS can defer/fail actions while locked, suspended, offline, after a restart, or when a required permission is missing. The Mac is not involved in the automation.

Changes appear after the next successful export plus up to one minute of visible-dashboard polling. A **Check for updates** button fetches the most recent server copy; it does not run the native export. The dashboard always shows the actual last received timestamp, never a fabricated live-sync indicator.

## Data contract

This is a fictional example, not live Apple data:

```json
{
  "version": 1,
  "device": "Kitchen iPad",
  "exportedAt": "2026-12-11T12:00:00-06:00",
  "reminders": [
    {
      "title": "Example reminder",
      "completed": false,
      "due": "2026-12-12",
      "priority": "low",
      "list": "Personal"
    }
  ],
  "events": [
    {
      "title": "Example event",
      "start": "2026-12-12T09:00:00-06:00",
      "end": "2026-12-12T10:00:00-06:00",
      "calendar": "Personal",
      "allDay": false
    }
  ]
}
```

Limits: 1 MB JSON body; 1,000 items per section; titles at most 500 characters; list/calendar/device names bounded; notes at most 1,000 characters. Invalid batches are rejected as a whole and leave the previous snapshot intact. Dates require valid ISO timestamps with offsets; reminders may have an empty due date. A stale/duplicate export returns HTTP 409 rather than replacing newer data.

## Disconnect, clear and recover

- **Disconnect display** clears this browser’s cached Apple snapshot, signs out the display and disables its automatic polling. It does not delete native data or the private server copy.
- **Delete stored snapshot** deletes the cloud copy and this display’s cache. Disable the iPad export automation first if you want it to stay deleted. Other paired displays clear their copy when they next check successfully.
- **Clear all local HomeHub data** also disconnects this display, but does not remove cloud or native data. JSON HomeHub backups do not include Apple snapshots or pairing credentials.
- Stop the Shortcut or revoke its permissions in iPad Settings to stop native exports. Rotate the upload token if a private Shortcut was shared accidentally. Rotate the session secret to revoke all display sessions, then delete/re-export the old encrypted snapshot.
- If storage/network fails, HomeHub keeps its last validated local snapshot and labels it saved data. Fix the connection and run a new export. The normal local calendar/reminders continue working without the integration.

## Provider and platform references

- [Apple Find and Filter actions](https://support.apple.com/guide/shortcuts/intro-to-find-and-filter-actions-apd3c845e881/ios)
- [Apple API requests in Shortcuts](https://support.apple.com/en-lamr/guide/shortcuts/apd58d46713f/ios)
- [Apple personal automations that run automatically](https://support.apple.com/en-au/guide/shortcuts/-apd602971e63/ios)
- [Upstash Redis REST API](https://upstash.com/docs/redis/features/restapi)
- [Upstash free-tier pricing and limits](https://upstash.com/pricing/redis)

The native iPad app and always-on Mac bridge alternatives are not required or installed. The application implementation can be tested without native data; actual unattended export behavior must be confirmed on the iPad after permissions and private credentials are configured.

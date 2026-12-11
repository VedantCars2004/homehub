import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const secrets = Object.fromEntries(
  ['APPLE_SYNC_UPLOAD_TOKEN', 'APPLE_SYNC_VIEW_CODE', 'APPLE_SYNC_SESSION_SECRET'].map((key) => [
    key,
    randomBytes(32).toString('base64url'),
  ]),
);
const lines = Object.entries(secrets)
  .map(([key, value]) => `${key}=${value}`)
  .join('\n');
if (process.argv.includes('--write')) {
  const original = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '';
  const kept = original
    .split('\n')
    .filter((line) => !Object.keys(secrets).some((key) => line.startsWith(key + '=')))
    .join('\n')
    .trimEnd();
  writeFileSync(
    '.env.local',
    (kept ? kept + '\n\n' : '') +
      '# Private Apple sync secrets generated locally. Never commit this file.\n' +
      lines +
      '\n',
    { mode: 0o600 },
  );
  console.log(
    'Saved three private Apple sync secrets to .env.local. Existing unrelated settings were preserved. Add Upstash REST credentials and use the values locally for deployment/Shortcuts pairing.',
  );
} else {
  console.log(
    'Private Apple sync secrets — keep these out of Git and screenshots.\n\n' +
      lines +
      '\n\nSet all three on your deployment. Use only UPLOAD_TOKEN in the iPad Shortcut; enter only VIEW_CODE in HomeHub Settings. SESSION_SECRET stays on the server.\nRun with --write to save new secrets into ignored .env.local instead of printing them. Running again rotates secrets and invalidates existing sessions/encrypted snapshots.',
  );
}

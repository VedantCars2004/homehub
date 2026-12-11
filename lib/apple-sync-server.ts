import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { parseAppleSnapshot, type AppleSnapshot } from './apple-sync';

export type AppleSyncConfig = {
  uploadToken: string;
  viewCode: string;
  sessionSecret: string;
  namespace: string;
};
export interface AppleSyncStorage {
  get(): Promise<string | null>;
  version(): Promise<number | null>;
  put(exportedAt: number, encrypted: string): Promise<boolean>;
  clear(): Promise<void>;
  allowLogin(key: string): Promise<boolean>;
}
const COOKIE = 'homehub_apple_session';
const SESSION_SECONDS = 14 * 86400;
const MAX_BYTES = 1024 * 1024;
class HTTPError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
function response(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}
function equal(a: string, b: string) {
  return timingSafeEqual(
    createHash('sha256').update(a).digest(),
    createHash('sha256').update(b).digest(),
  );
}
function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin)
    throw new HTTPError('This request must come from your HomeHub display.', 403);
}
function secure(request: Request) {
  const u = new URL(request.url);
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))
    throw new HTTPError('Apple sync requires an HTTPS deployment.', 400);
}
function signature(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}
function session(request: Request, config: AppleSyncConfig, now: Date) {
  const token =
    request.headers
      .get('cookie')
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(COOKIE + '='))
      ?.slice(COOKIE.length + 1) || '';
  const [expiry, nonce, sig, ...extra] = token.split('.');
  const time = Number(expiry);
  return (
    !extra.length &&
    typeof sig === 'string' &&
    /^\d+$/.test(expiry) &&
    /^[A-Za-z0-9_-]{16}$/.test(nonce || '') &&
    Number.isFinite(time) &&
    time > now.getTime() &&
    time <= now.getTime() + SESSION_SECONDS * 1000 + 60000 &&
    equal(sig, signature(expiry + '.' + nonce, config.sessionSecret))
  );
}
function cookie(request: Request, value: string, age: number) {
  return `${COOKIE}=${value}; Path=/api/apple-sync; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}
async function json(request: Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    throw new HTTPError('Send an application/json request body.', 415);
  const size = Number(request.headers.get('content-length'));
  if (size > MAX_BYTES) throw new HTTPError('Snapshot is too large (1 MB maximum).', 413);
  if (!request.body) throw new HTTPError('A JSON body is required.', 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BYTES) {
        await reader.cancel();
        throw new HTTPError('Snapshot is too large (1 MB maximum).', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HTTPError('The request body is not valid JSON.', 400);
  }
}
export function encryptSnapshot(snapshot: AppleSnapshot, secret: string) {
  const iv = randomBytes(12),
    key = createHash('sha256').update(secret).digest(),
    cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(snapshot), 'utf8'),
    cipher.final(),
  ]);
  return [
    'v1',
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}
export function decryptSnapshot(value: string, secret: string): AppleSnapshot {
  const [version, iv, tag, body, ...extra] = value.split('.');
  if (version !== 'v1' || extra.length || !iv || !tag || !body)
    throw new Error('Invalid encrypted snapshot.');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    createHash('sha256').update(secret).digest(),
    Buffer.from(iv, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  const parsed = JSON.parse(
    Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString(
      'utf8',
    ),
  );
  return parseAppleSnapshot(parsed, new Date(parsed.receivedAt));
}
export function createAppleSyncService(
  config: AppleSyncConfig | null,
  storage: AppleSyncStorage,
  clock = () => new Date(),
) {
  const configured = () => {
    if (!config) throw new HTTPError('Apple sync is not configured on this deployment.', 503);
    return config;
  };
  const renew = (request: Request, c: AppleSyncConfig) => {
    const expiry = String(clock().getTime() + SESSION_SECONDS * 1000);
    const nonce = randomBytes(12).toString('base64url');
    return cookie(
      request,
      expiry + '.' + nonce + '.' + signature(expiry + '.' + nonce, c.sessionSecret),
      SESSION_SECONDS,
    );
  };
  const guard = (fn: (request: Request) => Promise<Response>) => async (request: Request) => {
    try {
      secure(request);
      return await fn(request);
    } catch (e) {
      if (e instanceof HTTPError) return response({ error: e.message }, e.status);
      return response(
        {
          error:
            'Private Apple sync storage is unavailable. Saved display data has not been changed.',
        },
        502,
      );
    }
  };
  return {
    status: guard(async (request) => {
      if (!config) return response({ configured: false, paired: false, snapshot: null });
      if (!session(request, config, clock()))
        return response({ configured: true, paired: false, snapshot: null });
      const known = request.headers.get('if-none-match');
      if (known && /^"apple-\d+"$/.test(known)) {
        const version = await storage.version();
        if (version !== null && known === '"apple-' + version + '"')
          return new Response(null, {
            status: 304,
            headers: {
              'Cache-Control': 'private, no-store',
              'Set-Cookie': renew(request, config),
              ETag: known,
            },
          });
      }
      const saved = await storage.get();
      return response(
        {
          configured: true,
          paired: true,
          snapshot: saved ? decryptSnapshot(saved, config.sessionSecret) : null,
        },
        200,
        { 'Set-Cookie': renew(request, config) },
      );
    }),
    upload: guard(async (request) => {
      const c = configured();
      const auth = request.headers.get('authorization') || '';
      if (!auth.startsWith('Bearer ') || !equal(auth.slice(7), c.uploadToken))
        throw new HTTPError('Upload authorization failed.', 401);
      let snapshot: AppleSnapshot;
      try {
        snapshot = parseAppleSnapshot(await json(request), clock());
      } catch (e) {
        if (e instanceof HTTPError) throw e;
        throw new HTTPError(e instanceof Error ? e.message : 'Invalid Apple snapshot.', 400);
      }
      if (!snapshot.reminders || !snapshot.events)
        throw new HTTPError(
          'Send both reminders and events arrays; use [] for an intentionally empty section.',
          400,
        );
      const accepted = await storage.put(
        Date.parse(snapshot.exportedAt),
        encryptSnapshot(snapshot, c.sessionSecret),
      );
      if (!accepted)
        throw new HTTPError(
          'A newer or identical Apple export is already stored. Run a fresh export to update it.',
          409,
        );
      return response({
        ok: true,
        receivedAt: snapshot.receivedAt,
        reminders: snapshot.reminders.length,
        events: snapshot.events.length,
      });
    }),
    pair: guard(async (request) => {
      sameOrigin(request);
      const c = configured();
      const key = createHash('sha256')
        .update(
          (request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown').trim().slice(0, 100),
        )
        .digest('hex');
      if (!(await storage.allowLogin(key)))
        throw new HTTPError('Too many pairing attempts. Try again in ten minutes.', 429);
      const body = await json(request);
      if (typeof body?.code !== 'string' || body.code.length > 500 || !equal(body.code, c.viewCode))
        throw new HTTPError('The display pairing code is incorrect.', 401);
      return response({ ok: true }, 200, { 'Set-Cookie': renew(request, c) });
    }),
    unpair: guard(async (request) => {
      sameOrigin(request);
      return response({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
    }),
    clear: guard(async (request) => {
      sameOrigin(request);
      const c = configured();
      if (!session(request, c, clock()))
        throw new HTTPError('Pair this display before clearing its stored Apple snapshot.', 401);
      await storage.clear();
      return response({ ok: true });
    }),
  };
}
export function appleSyncEnvironment() {
  const uploadToken = process.env.APPLE_SYNC_UPLOAD_TOKEN || '',
    viewCode = process.env.APPLE_SYNC_VIEW_CODE || '',
    sessionSecret = process.env.APPLE_SYNC_SESSION_SECRET || '',
    url = process.env.UPSTASH_REDIS_REST_URL || '',
    token = process.env.UPSTASH_REDIS_REST_TOKEN || '';
  let valid = false;
  try {
    const u = new URL(url);
    valid =
      u.protocol === 'https:' &&
      u.hostname.endsWith('.upstash.io') &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash;
  } catch {
    /* incomplete setup */
  }
  const namespace = process.env.APPLE_SYNC_NAMESPACE || 'homehub:apple:v1';
  const config: AppleSyncConfig | null =
    valid &&
    !!token &&
    uploadToken.length >= 32 &&
    viewCode.length >= 32 &&
    sessionSecret.length >= 32 &&
    namespace.length <= 100
      ? { uploadToken, viewCode, sessionSecret, namespace }
      : null;
  return { config, url, token, namespace };
}
export function redisAppleStorage(url: string, token: string, namespace: string): AppleSyncStorage {
  async function command(args: (string | number)[]) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error('Storage request failed.');
    const data = await res.json();
    if (data.error) throw new Error('Storage command failed.');
    return data.result;
  }
  const key = namespace + ':snapshot';
  return {
    get: async () => {
      const result = await command(['HGET', key, 'payload']);
      return typeof result === 'string' ? result : null;
    },
    version: async () => {
      const value = await command(['HGET', key, 'time']);
      return value === null ? null : Number(value);
    },
    put: async (time, value) =>
      Number(
        await command([
          'EVAL',
          "local old = tonumber(redis.call('HGET',KEYS[1],'time') or '-1'); if old >= tonumber(ARGV[1]) then return 0 end; redis.call('HSET',KEYS[1],'time',ARGV[1],'payload',ARGV[2]); redis.call('EXPIRE',KEYS[1],604800); return 1",
          1,
          key,
          time,
          value,
        ]),
      ) === 1,
    clear: async () => {
      await command(['DEL', key]);
    },
    allowLogin: async (hash) =>
      Number(
        await command([
          'EVAL',
          "local n = redis.call('INCR',KEYS[1]); if n == 1 then redis.call('EXPIRE',KEYS[1],600) end; return n",
          1,
          namespace + ':login:' + hash,
        ]),
      ) <= 10,
  };
}
export function productionAppleSync() {
  const { config, url, token, namespace } = appleSyncEnvironment();
  return createAppleSyncService(config, redisAppleStorage(url, token, namespace));
}

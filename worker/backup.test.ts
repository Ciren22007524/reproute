/**
 * 雲端備份 API 的測試：用本機金鑰簽 token、記憶體版的假 D1，不連網路。
 * 重點是每位使用者只能讀寫自己的備份。
 */
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { MAX_BACKUP_BYTES } from './backup';

const ISSUER = 'https://auth.example.com';
const AUDIENCE = 'reproute';

/** 只實作 backup.ts 用到的兩個查詢。 */
function fakeD1() {
  const rows = new Map<string, { data: string; size: number; updated_at: number }>();
  const db = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            first: () => {
              const row = rows.get(String(args[0]));
              return Promise.resolve(
                sql.startsWith('SELECT') && row
                  ? { data: row.data, updated_at: row.updated_at }
                  : null,
              );
            },
            run: () => {
              const [userId, data, size, updatedAt] = args as [string, string, number, number];
              rows.set(userId, { data, size, updated_at: updatedAt });
              return Promise.resolve({ success: true });
            },
          };
        },
      };
    },
  };
  return { db: db as unknown as D1Database, rows };
}

let privateKey: CryptoKey;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  const jwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: 'k', alg: 'RS256' };
  const jwks = createLocalJWKSet({ keys: [jwk] });
  app = createApp({ getKey: () => jwks });
});

function sign(sub: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: 'k' })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(sub)
    .setExpirationTime('15m')
    .sign(privateKey);
}

function env(db?: D1Database) {
  return {
    AUTH_ISSUER: ISSUER,
    AUTH_JWKS_URL: `${ISSUER}/oidc/jwks`,
    AUTH_AUDIENCE: AUDIENCE,
    AUTH_TOKEN_HEADER: 'Authorization',
    ...(db ? { DB: db } : {}),
  } as unknown as Env;
}

const backup = JSON.stringify({ format: 'reproute-backup', version: 1, gyms: [] });

async function put(token: string | null, body: string, db?: D1Database) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return app.request('/api/backup', { method: 'PUT', headers, body }, env(db));
}

async function get(token: string | null, db?: D1Database) {
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  return app.request('/api/backup', { headers }, env(db));
}

describe('PUT /api/backup', () => {
  it('上傳後可以讀回同一份備份', async () => {
    const { db } = fakeD1();
    const token = await sign('user-a');
    const saved = await put(token, backup, db);
    expect(saved.status).toBe(200);
    const read = await get(token, db);
    expect(read.status).toBe(200);
    const body = (await read.json()) as { backup: unknown; updatedAt: number };
    expect(body.backup).toEqual(JSON.parse(backup));
    expect(typeof body.updatedAt).toBe('number');
  });

  it('沒有 token 時回 401，不寫入', async () => {
    const { db, rows } = fakeD1();
    expect((await put(null, backup, db)).status).toBe(401);
    expect(rows.size).toBe(0);
  });

  it('不是 RepRoute 備份時回 400 invalid_backup', async () => {
    const { db, rows } = fakeD1();
    const token = await sign('user-a');
    const bad = await put(token, JSON.stringify({ format: 'other', version: 1 }), db);
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: 'invalid_backup' });
    expect((await put(token, 'not json', db)).status).toBe(400);
    expect(rows.size).toBe(0);
  });

  it('超過大小上限時回 413 backup_too_large', async () => {
    const { db, rows } = fakeD1();
    const token = await sign('user-a');
    const huge = JSON.stringify({
      format: 'reproute-backup',
      version: 1,
      pad: 'x'.repeat(MAX_BACKUP_BYTES),
    });
    const res = await put(token, huge, db);
    expect(res.status).toBe(413);
    expect(rows.size).toBe(0);
  });

  it('沒有綁定 D1 時回 503 storage_not_configured', async () => {
    const token = await sign('user-a');
    expect((await put(token, backup)).status).toBe(503);
    expect((await get(token)).status).toBe(503);
  });
});

describe('GET /api/backup', () => {
  it('沒有 token 時回 401', async () => {
    const { db } = fakeD1();
    expect((await get(null, db)).status).toBe(401);
  });

  it('只讀得到自己的備份：別人上傳過也回 404', async () => {
    const { db } = fakeD1();
    await put(await sign('user-a'), backup, db);
    const other = await get(await sign('user-b'), db);
    expect(other.status).toBe(404);
    expect(await other.json()).toEqual({ error: 'not_found' });
  });

  it('各自上傳時互不覆蓋', async () => {
    const { db, rows } = fakeD1();
    const second = JSON.stringify({ format: 'reproute-backup', version: 1, gyms: [1] });
    await put(await sign('user-a'), backup, db);
    await put(await sign('user-b'), second, db);
    expect(rows.get('user-a')?.data).toBe(backup);
    expect(rows.get('user-b')?.data).toBe(second);
  });
});

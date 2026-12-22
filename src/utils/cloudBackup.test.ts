/** 自家雲端備份傳輸：帶 token、錯誤碼對應、本機先擋超過上限的備份。 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_BACKUP_MAX_BYTES } from '../../shared/backup';
import { CloudBackupError, loadCloudBackup, uploadCloudBackup } from './cloudBackup';

function stubFetch(status: number, body: unknown) {
  const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
    return 'resolved';
  } catch (cause) {
    return cause instanceof CloudBackupError ? cause.code : 'other';
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('上傳雲端備份', () => {
  it('以 Bearer token 送出 PUT 並回傳伺服器時間', async () => {
    const fetch = stubFetch(200, { updatedAt: 123 });
    expect(await uploadCloudBackup('tok', '{"format":"reproute-backup"}')).toBe(123);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/backup');
    expect(init.method).toBe('PUT');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('超過雲端上限時不送出', async () => {
    const fetch = stubFetch(200, { updatedAt: 1 });
    const huge = 'x'.repeat(CLOUD_BACKUP_MAX_BYTES + 1);
    expect(await codeOf(uploadCloudBackup('tok', huge))).toBe('too_large');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('依狀態碼回報原因', async () => {
    stubFetch(401, { error: 'unauthorized' });
    expect(await codeOf(uploadCloudBackup('tok', '{}'))).toBe('unauthorized');
    stubFetch(503, { error: 'storage_not_configured' });
    expect(await codeOf(uploadCloudBackup('tok', '{}'))).toBe('not_configured');
    stubFetch(500, {});
    expect(await codeOf(uploadCloudBackup('tok', '{}'))).toBe('failed');
  });
});

describe('讀取雲端備份', () => {
  it('回傳備份內容的 JSON 字串', async () => {
    const fetch = stubFetch(200, { updatedAt: 1, backup: { format: 'reproute-backup' } });
    expect(await loadCloudBackup('tok')).toBe('{"format":"reproute-backup"}');
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('還沒有備份時回傳 null', async () => {
    stubFetch(404, { error: 'not_found' });
    expect(await loadCloudBackup('tok')).toBeNull();
  });
});

/** 確認 Drive 設定公開端點只傳回用戶端 ID。 */
import { describe, expect, it } from 'vitest';
import { createApp } from './app';

describe('Google Drive 設定', () => {
  it('沒有用戶端 ID 時回傳空值', async () => {
    const result = await createApp().request('/api/drive-config');
    expect(await result.json()).toEqual({ clientId: null });
  });

  it('只回傳已清理的公開用戶端 ID', async () => {
    const result = await createApp().request('/api/drive-config', undefined, {
      GOOGLE_WEB_CLIENT_ID: ' example.apps.googleusercontent.com ',
      GOOGLE_WEB_CLIENT_SECRET: 'private',
    });
    expect(await result.json()).toEqual({ clientId: 'example.apps.googleusercontent.com' });
  });
});

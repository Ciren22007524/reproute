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

describe('登入設定', () => {
  it('缺少 issuer 或 client ID 時兩者都回空值，前端不顯示登入', async () => {
    const empty = { issuer: null, clientId: null };
    expect(await (await createApp().request('/api/login-config')).json()).toEqual(empty);
    const onlyIssuer = await createApp().request('/api/login-config', undefined, {
      AUTH_ISSUER: 'https://auth.example.com',
    });
    expect(await onlyIssuer.json()).toEqual(empty);
    const onlyClient = await createApp().request('/api/login-config', undefined, {
      AUTH_CLIENT_ID: 'reproute',
    });
    expect(await onlyClient.json()).toEqual(empty);
  });

  it('只回傳清理過的 issuer 與 client ID，不帶出其他設定', async () => {
    const result = await createApp().request('/api/login-config', undefined, {
      AUTH_ISSUER: ' https://auth.example.com/ ',
      AUTH_CLIENT_ID: ' reproute ',
      AUTH_AUDIENCE: 'reproute',
      GOOGLE_WEB_CLIENT_SECRET: 'private',
    });
    expect(await result.json()).toEqual({
      issuer: 'https://auth.example.com',
      clientId: 'reproute',
    });
  });
});

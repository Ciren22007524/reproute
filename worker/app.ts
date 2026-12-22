/**
 * Hono API 的路由（/api/*）。
 *
 * 和 index.ts 分開，是為了讓測試可以換掉驗證用的金鑰來源。
 * 前端靜態檔由 wrangler.jsonc 的 assets 處理，不會進到這裡。
 */
import { Hono } from 'hono';
import type { LoginConfig } from '../shared/auth';
import { requireAuth, type AuthMiddlewareOptions } from './auth/middleware';

export function createApp(authOptions: AuthMiddlewareOptions = {}) {
  const auth = requireAuth(authOptions);

  return (
    new Hono<{ Bindings: Env }>()
      .basePath('/api')
      // 公開：健康檢查，不需要登入
      .get('/health', (c) => c.json({ ok: true, service: 'reproute' }))
      .get('/drive-config', (c) =>
        c.json({ clientId: c.env?.GOOGLE_WEB_CLIENT_ID?.trim() || null }),
      )
      // 公開：前端登入 auth-service 需要的簽發者與純前端 client ID（都不是機密）；
      // 任一個沒設定就回空值，前端隱藏登入入口
      .get('/login-config', (c) => {
        const issuer = c.env?.AUTH_ISSUER?.trim().replace(/\/+$/, '');
        const clientId = c.env?.AUTH_CLIENT_ID?.trim();
        return c.json<LoginConfig>(
          issuer && clientId ? { issuer, clientId } : { issuer: null, clientId: null },
        );
      })
      // 需要登入：目前的使用者
      .get('/me', auth, (c) => c.json(c.var.user))
  );
}

/** 前端可用 hono/client 的 hc<AppType>() 取得有型別的 API client */
export type AppType = ReturnType<typeof createApp>;

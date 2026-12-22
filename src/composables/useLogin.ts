/**
 * 自家雲端登入（auth-service 標準 OIDC）。本機功能不需要登入；
 * 只有設定了 client ID 才顯示登入，狀態在模組層級，整個 App 共用。
 */
import { computed, readonly, ref } from 'vue';
import * as oauth from 'oauth4webapi';
import type { CurrentUser, LoginConfig } from '../../shared/auth';
import {
  loadLoginSession,
  saveLoginSession,
  savePendingLogin,
  takePendingLogin,
  type LoginSession,
} from '@/db/authSession';
import { authorizationUrl, callbackParams, CALLBACK_PATH, safeReturnTo } from '@/utils/oidc';

const config = ref<LoginConfig | null>(null);
const session = ref<LoginSession | null>(loadLoginSession());
let configLoading: Promise<LoginConfig> | undefined;

async function fetchConfig(): Promise<LoginConfig> {
  const empty: LoginConfig = { issuer: null, clientId: null };
  try {
    const response = await fetch('/api/login-config', { headers: { Accept: 'application/json' } });
    const value = response.ok ? ((await response.json()) as LoginConfig) : empty;
    config.value = value.issuer && value.clientId ? value : empty;
  } catch {
    // 離線或本機沒有 Worker：不顯示登入，本機功能照常使用
    config.value = empty;
  }
  return config.value;
}

function loadConfig() {
  configLoading ??= fetchConfig();
  return configLoading;
}

/** 從 discovery 取得端點；issuer 必須和設定完全相同（由 oauth4webapi 檢查）。 */
async function discover(issuer: string): Promise<oauth.AuthorizationServer> {
  const url = new URL(issuer);
  return oauth.processDiscoveryResponse(url, await oauth.discoveryRequest(url));
}

/** 提供登入狀態、登入、處理回呼與登出。 */
export function useLogin() {
  void loadConfig();
  const available = computed(() => !!config.value?.clientId);
  const user = computed<CurrentUser | null>(() =>
    session.value ? { id: session.value.sub, email: session.value.email ?? '' } : null,
  );

  /** 導向 auth-service 登入，完成後回到目前頁面。 */
  async function login(returnTo: string) {
    const { issuer, clientId } = await loadConfig();
    if (!issuer || !clientId) throw new Error('Login is not configured');
    const as = await discover(issuer);
    const verifier = oauth.generateRandomCodeVerifier();
    const state = oauth.generateRandomState();
    const nonce = oauth.generateRandomNonce();
    savePendingLogin({ state, nonce, verifier, returnTo: safeReturnTo(returnTo) });
    const url = authorizationUrl(as, clientId, window.location.origin, {
      state,
      nonce,
      challenge: await oauth.calculatePKCECodeChallenge(verifier),
    });
    window.location.assign(url.href);
  }

  /** 處理 /auth/callback：比對 state、交換授權碼、驗證 ID token 的 nonce，成功後回傳要回到的路徑。 */
  async function completeLogin(callbackUrl: URL): Promise<string> {
    // 不論成功與否都先取出暫存，同一組 state 只能用一次
    const pending = takePendingLogin();
    const { issuer, clientId } = await loadConfig();
    if (!pending || !issuer || !clientId) throw new Error('No pending login');
    const as = await discover(issuer);
    const client: oauth.Client = { client_id: clientId };
    const params = callbackParams(as, clientId, callbackUrl, pending.state);
    const origin = window.location.origin;
    const response = await oauth.authorizationCodeGrantRequest(
      as,
      client,
      oauth.None(),
      params,
      origin + CALLBACK_PATH,
      pending.verifier,
      { additionalParameters: { resource: origin } },
    );
    const result = await oauth.processAuthorizationCodeResponse(as, client, response, {
      expectedNonce: pending.nonce,
      requireIdToken: true,
    });
    const claims = oauth.getValidatedIdTokenClaims(result);
    if (!claims) throw new Error('Missing ID token');
    const expiresIn = typeof result.expires_in === 'number' ? result.expires_in : 300;
    const value: LoginSession = {
      accessToken: result.access_token,
      // 提早 30 秒視為過期，避免剛好在請求途中失效
      expiresAt: Date.now() + Math.max(0, expiresIn - 30) * 1000,
      sub: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : null,
    };
    saveLoginSession(value);
    session.value = value;
    return pending.returnTo;
  }

  /** 只清除這台裝置上的登入；auth-service 的登入狀態保留，下次登入可免再選帳號。 */
  function logout() {
    saveLoginSession(null);
    session.value = null;
  }

  /** 呼叫需要登入的 /api 時使用；過期就視為未登入。 */
  function accessToken(): string | null {
    const current = loadLoginSession();
    if (!current) session.value = null;
    return current?.accessToken ?? null;
  }

  return {
    available,
    user,
    session: readonly(session),
    login,
    completeLogin,
    logout,
    accessToken,
  };
}

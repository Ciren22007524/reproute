/**
 * auth-service 的 OIDC 登入步驟（Authorization Code + PKCE S256，純前端 client）。
 * 協定細節交給 oauth4webapi，這裡只組合 RepRoute 需要的參數，方便測試。
 */
import * as oauth from 'oauth4webapi';

/**
 * 要求的 scope：openid 取得 ID token；email 顯示帳號；api 搭配 resource 取得 JWT access token，
 * Worker 才能用 JWKS 驗證。不要 offline_access，登入只維持到 token 到期或關掉分頁。
 */
export const LOGIN_SCOPE = 'openid email api';

/** 登入回呼路徑，需在 auth-service 註冊為完整網址（例如 https://<網域>/auth/callback）。 */
export const CALLBACK_PATH = '/auth/callback';

/** 登入完成後只允許回到 App 內的路徑，避免被導去外部網站。 */
export function safeReturnTo(path: string): string {
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith(CALLBACK_PATH)
    ? path
    : '/';
}

/** 組出導向 auth-service 的授權網址。 */
export function authorizationUrl(
  as: oauth.AuthorizationServer,
  clientId: string,
  origin: string,
  values: { state: string; nonce: string; challenge: string },
): URL {
  if (!as.authorization_endpoint) throw new Error('Missing authorization endpoint');
  const url = new URL(as.authorization_endpoint);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', origin + CALLBACK_PATH);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', LOGIN_SCOPE);
  url.searchParams.set('code_challenge', values.challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('state', values.state);
  url.searchParams.set('nonce', values.nonce);
  // resource 是這個 client 註冊的網頁來源，auth-service 才會發 JWT access token
  url.searchParams.set('resource', origin);
  return url;
}

/** 驗證回呼網址：state 必須和導向前保存的完全相同，有 error 參數也拒絕。 */
export function callbackParams(
  as: oauth.AuthorizationServer,
  clientId: string,
  callbackUrl: URL,
  expectedState: string,
): URLSearchParams {
  return oauth.validateAuthResponse(as, { client_id: clientId }, callbackUrl, expectedState);
}

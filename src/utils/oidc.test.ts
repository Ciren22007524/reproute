/** 登入授權網址、回呼 state 驗證與回跳路徑限制的測試。 */
import { describe, expect, it } from 'vitest';
import type { AuthorizationServer } from 'oauth4webapi';
import { authorizationUrl, callbackParams, CALLBACK_PATH, LOGIN_SCOPE, safeReturnTo } from './oidc';

const as: AuthorizationServer = {
  issuer: 'https://auth.example.com',
  authorization_endpoint: 'https://auth.example.com/oidc/auth',
  token_endpoint: 'https://auth.example.com/oidc/token',
};
const origin = 'https://reproute.example.com';

function callback(query: string) {
  return new URL(`${origin}${CALLBACK_PATH}?${query}`);
}

describe('授權網址', () => {
  it('帶 PKCE S256、state、nonce、resource 與固定的回呼網址', () => {
    const url = authorizationUrl(as, 'reproute', origin, {
      state: 's',
      nonce: 'n',
      challenge: 'c',
    });
    expect(url.origin + url.pathname).toBe(as.authorization_endpoint);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'reproute',
      redirect_uri: `${origin}/auth/callback`,
      response_type: 'code',
      scope: LOGIN_SCOPE,
      code_challenge: 'c',
      code_challenge_method: 'S256',
      state: 's',
      nonce: 'n',
      resource: origin,
    });
  });
});

describe('回呼驗證', () => {
  it('state 相同時取出授權碼', () => {
    const params = callbackParams(
      as,
      'reproute',
      callback('code=abc&state=s&iss=https%3A%2F%2Fauth.example.com'),
      's',
    );
    expect(params.get('code')).toBe('abc');
  });

  it('state 不同或缺少時拒絕', () => {
    expect(() => callbackParams(as, 'reproute', callback('code=abc&state=evil'), 's')).toThrow();
    expect(() => callbackParams(as, 'reproute', callback('code=abc'), 's')).toThrow();
  });

  it('auth-service 回傳錯誤時拒絕', () => {
    expect(() =>
      callbackParams(as, 'reproute', callback('error=access_denied&state=s'), 's'),
    ).toThrow();
  });
});

describe('登入後回到的路徑', () => {
  it('只允許 App 內的路徑', () => {
    expect(safeReturnTo('/history')).toBe('/history');
    expect(safeReturnTo('https://evil.example.com')).toBe('/');
    expect(safeReturnTo('//evil.example.com')).toBe('/');
    expect(safeReturnTo('/auth/callback?code=x')).toBe('/');
  });
});

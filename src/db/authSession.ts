/**
 * 登入狀態的保存：導向 auth-service 前的 state／nonce／PKCE verifier，以及登入後的 token。
 * 放在 sessionStorage，關掉分頁就清除；不進 IndexedDB 與備份，也不寫進 log。
 */

/** 導向登入前暫存，回呼時用來比對與交換授權碼。 */
export interface PendingLogin {
  /** 防 CSRF：回呼時必須完全相同。 */
  state: string;
  /** 防重放：ID token 的 nonce 必須相同。 */
  nonce: string;
  /** PKCE verifier，交換授權碼時送出。 */
  verifier: string;
  /** 登入完成後回到的 App 內路徑。 */
  returnTo: string;
}

/** 登入後保存的 session。 */
export interface LoginSession {
  /** 呼叫自家 API 用的 JWT access token。 */
  accessToken: string;
  /** access token 到期時間（毫秒）。 */
  expiresAt: number;
  /** ID token 的 sub，固定的使用者 id。 */
  sub: string;
  /** 顯示用的 email；沒有授權 email 時為 null。 */
  email: string | null;
}

const PENDING_KEY = 'reproute.login.pending';
const SESSION_KEY = 'reproute.login.session';

function storage(): Storage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

function read<T>(key: string, valid: (value: unknown) => value is T): T | null {
  try {
    const raw = storage()?.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return valid(value) ? value : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) storage()?.removeItem(key);
    else storage()?.setItem(key, JSON.stringify(value));
  } catch {
    // 私密瀏覽等情況下無法儲存，登入流程會在回呼時失敗並提示重試
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isPending(value: unknown): value is PendingLogin {
  return (
    isRecord(value) &&
    typeof value.state === 'string' &&
    typeof value.nonce === 'string' &&
    typeof value.verifier === 'string' &&
    typeof value.returnTo === 'string'
  );
}

function isSession(value: unknown): value is LoginSession {
  return (
    isRecord(value) &&
    typeof value.accessToken === 'string' &&
    typeof value.expiresAt === 'number' &&
    typeof value.sub === 'string' &&
    (value.email === null || typeof value.email === 'string')
  );
}

/** 暫存導向登入前的資料。 */
export function savePendingLogin(value: PendingLogin) {
  write(PENDING_KEY, value);
}

/** 取出並清除暫存；每次登入只能用一次，避免被重放。 */
export function takePendingLogin(): PendingLogin | null {
  const value = read(PENDING_KEY, isPending);
  write(PENDING_KEY, null);
  return value;
}

/** 讀取尚未過期的 session；過期的直接清除。 */
export function loadLoginSession(now = Date.now()): LoginSession | null {
  const value = read(SESSION_KEY, isSession);
  if (value && value.expiresAt > now) return value;
  write(SESSION_KEY, null);
  return null;
}

/** 保存或清除（null）登入 session。 */
export function saveLoginSession(value: LoginSession | null) {
  write(SESSION_KEY, value);
}

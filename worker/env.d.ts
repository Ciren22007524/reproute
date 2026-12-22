// Worker 的綁定與環境變數（D1、KV、Secrets、vars 等）。
// 執行期變數在 Cloudflare 後台設定；此處只定義型別，不含實際值。
interface Env {
  ASSETS: Fetcher;
  /** 雲端備份的 D1（migrations/）；沒綁定時 /api/backup 回 503。 */
  DB?: D1Database;
  /** Google Drive 的公開網頁 OAuth Client ID。 */
  GOOGLE_WEB_CLIENT_ID?: string;

  // 登入驗證（見 worker/auth/config.ts）
  /** token 簽發者，例如 https://<team>.cloudflareaccess.com */
  AUTH_ISSUER: string;
  /** 公開金鑰網址，例如 https://<team>.cloudflareaccess.com/cdn-cgi/access/certs */
  AUTH_JWKS_URL: string;
  /** 這個服務的識別；Cloudflare Access 時填應用程式的 AUD tag */
  AUTH_AUDIENCE: string;
  /** token 所在的標頭；Cloudflare Access 是 Cf-Access-Jwt-Assertion，auth-service 用 Authorization */
  AUTH_TOKEN_HEADER: string;
  /** auth-service 註冊的純前端 client ID（公開值），前端登入用；沒設定時不顯示登入 */
  AUTH_CLIENT_ID?: string;
}

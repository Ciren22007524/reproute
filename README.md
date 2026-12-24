# RepRoute

[![CI](https://github.com/Ciren22007524/reproute/actions/workflows/ci.yml/badge.svg)](https://github.com/Ciren22007524/reproute/actions/workflows/ci.yml)

個人健身課表 PWA：先清點常去健身房有哪些器材，再依這些器材排課與記錄訓練。器材被占用時按一下，自動重排順序或換成替代動作。

|                                            廠區器材清點                                             |                                          依廠區器材查動作                                           |                                              多日課表編輯                                               |
| :-------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/inventory.png" width="240" alt="廠區器材清點：逐項記錄數量與最重重量" /> | <img src="docs/screenshots/exercises.png" width="240" alt="動作資料庫：依廠區器材篩選可做的動作" /> | <img src="docs/screenshots/plan-editor.png" width="240" alt="多日課表編輯：設定動作、組數與每組目標" /> |

## 路線圖

| 階段 | 功能                                                                              | 狀態      |
| ---- | --------------------------------------------------------------------------------- | --------- |
| v0.1 | 廠區器材清點、JSON 匯出／匯入                                                     | ✅ 已完成 |
| v0.1 | 動作資料庫：依肌群、動作模式、廠區器材篩選，列出同模式替代動作                    | ✅ 已完成 |
| v0.1 | 單堂／多日課表編輯                                                                | ✅ 已完成 |
| v0.1 | 本機訓練紀錄：各組重量、次數、秒數、RIR／RPE，歷史快照                            | ✅ 已完成 |
| v0.1 | 完整資料 JSON 備份／還原                                                          | ✅ 已完成 |
| v0.1 | Google Drive 手動備份／還原（需設定公開 OAuth Client ID）                         | ✅ 已完成 |
| v0.1 | 改用 [auth-service](https://github.com/Ciren22007524/auth-service) 標準 OIDC 登入 | ✅ 已完成 |
| v0.2 | **器材被占用時一鍵自動重排或換成替代動作（核心功能）**                            | ✅ 已完成 |
| v0.3 | 依同動作歷史建議重量、組間倒數、訓練趨勢                                          | ✅ 已完成 |
| v0.4 | 依廠區器材自動產生可編輯課表                                                      | ✅ 已完成 |
| v0.4 | 訓練熱量粗估（輸入一次體重）                                                      | ✅ 已完成 |
| 選配 | 依個人回報比較廠區器材占用的時段                                                  | ✅ 已完成 |

所有資料先存在手機的 IndexedDB，沒有網路、不登入也能完整使用；雲端功能之後依功能個別授權。決策見 [docs/decisions.md](docs/decisions.md)。

需求與規劃見 [docs/requirements.md](docs/requirements.md)，目前進度與下一步見 [docs/STATUS.md](docs/STATUS.md)，已做的決定見 [docs/decisions.md](docs/decisions.md)。

## 技術棧

Quasar（Vue 3 + TypeScript）PWA ・ Hono on Cloudflare Workers ・ pnpm

資料採 local-first：IndexedDB（Dexie）為主要資料庫，有網路時同步到 Cloudflare D1 備份。

## 開發

### 用 GitHub Codespaces（建議）

在 GitHub 的 repo 頁面按 **Code → Codespaces → Create codespace on main**。
`.devcontainer/` 會自動裝好 Node 22、pnpm、所有套件和建議的擴充套件，完成後在終端機執行 `pnpm dev`，瀏覽器會自動開啟預覽。

### 指令

```bash
pnpm install
pnpm dev            # 前端開發伺服器（Quasar，PWA 模式，port 9200）
pnpm typecheck      # 前端 + Worker 型別檢查
pnpm test           # 單元測試（Worker、前端純函式、IndexedDB 資料存取）
pnpm lint           # ESLint 檢查並自動修正
pnpm format         # Prettier 排版所有檔案
pnpm worker:dev     # 打包後用 Wrangler 在本機跑完整的 Worker（前端 + /api，port 8787）
```

VS Code 存檔時會自動用 Prettier 排版；ESLint 的修正可用「Fix all auto-fixable problems」。

## 部署到 Cloudflare

```bash
pnpm wrangler login
pnpm deploy       # quasar build + wrangler deploy
```

本機功能不需應用程式登入。若正式網域仍套用 Cloudflare Access，瀏覽器會先被部署端攔截，需使用者在 Zero Trust 後台調整 RepRoute 正式網域的規則；本次程式不會自動取消遠端防護，預覽站可保留 Access。自家雲端 API 仍須驗證身分，不能因本機免登入而公開雲端資料。

### 自家雲端登入（auth-service）

右上選單的「登入自家雲端」走 auth-service 的標準 OIDC（Authorization Code + PKCE，純前端 client）。沒設定 `AUTH_CLIENT_ID` 時不顯示登入，本機功能照常使用。

1. 到 auth-service 的「註冊子系統」：類型選「純前端」，回呼網址填 `https://<RepRoute 網域>/auth/callback`（本機可再加 `http://localhost:8787/auth/callback`），scope 勾 `openid`、`email`、`api`
2. Cloudflare → Workers → `reproute` → Settings → Variables and Secrets，設定（都是公開值，不是 Secret）：

   | 變數                | 值                                      |
   | ------------------- | --------------------------------------- |
   | `AUTH_ISSUER`       | `https://auth.cirenjhong.com`           |
   | `AUTH_JWKS_URL`     | `https://auth.cirenjhong.com/oidc/jwks` |
   | `AUTH_AUDIENCE`     | 註冊得到的 client ID                    |
   | `AUTH_CLIENT_ID`    | 同上                                    |
   | `AUTH_TOKEN_HEADER` | `Authorization`                         |

3. 重新部署後，選單出現「登入自家雲端」。登入只保存在這個分頁（`sessionStorage`），關掉分頁或 token 到期就要重新登入；之後的雲端同步會用這個身分。

### 雲端備份的 D1

`/api/backup` 讓登入的使用者在 D1 存一份完整備份（每人一份，後上傳的覆蓋先前的）。沒設定時回 `503 storage_not_configured`，其他功能照常。

1. Cloudflare → Storage & Databases → D1 → Create，名稱 `reproute`，建立後複製 Database ID（可以貼給 AI，不是機密）
2. `wrangler.jsonc` 取消 `d1_databases` 的註解並填入 Database ID
3. `pnpm db:migrate` 建立資料表，再部署

| API               | 說明                                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/backup` | 讀回自己的備份：`{ updatedAt, backup }`；沒有時 `404 not_found`                                                                         |
| `PUT /api/backup` | 本文是 `reproute-backup` 格式的 JSON，上限約 1.9 MB；格式不對 `400 invalid_backup`、太大 `413 backup_too_large`；成功回 `{ updatedAt }` |

兩個端點都需要登入（`AUTH_*` 設定），使用者只以 token 的 `sub` 區分。設定完成後，「備份與還原」頁會出現「自家雲端備份」（見 [docs/backup.md](docs/backup.md)）。

### 更新到新版

合併到 `main` 部署後，已開著的 App 最晚一小時內會偵測到新版，跳出一行「RepRoute 已更新，重新整理後使用新版」，按「重新整理」即可；不會自動重整，避免訓練中還沒儲存的輸入被清掉。若在更新後切換分頁時舊的程式檔已被清掉，App 會自動整頁載入該頁一次。

## 本機使用

器材清點、課表與訓練紀錄不需登入。今日訓練可選課表開始，保存各組重量、次數／秒數與 RIR／RPE，結束後在紀錄查看。器材被占用時按「器材被占用」，App 會自動往後排或換成替代動作。操作與資料保護見 [docs/workouts.md](docs/workouts.md)。Google Drive 和自家雲端登入都是按功能選用的連接，不是本機使用前提。

## 手動課表

「課表 → 新增課表」可選單堂或多日模式，編輯動作順序、組數及每組次數／秒數，手動儲存到這台裝置。操作與保存範圍見 [docs/plans.md](docs/plans.md)。

## 備份與動作查詢

- 右上本機狀態選單的「備份與還原」可下載廠區、課表、已完成及進行中訓練的完整 JSON，再以新增副本還原；見 [docs/backup.md](docs/backup.md)。
- 廠區清點頁可匯出 JSON；廠區清單的「匯入廠區備份」可預覽並還原成新副本，不覆蓋原有廠區。廠區清單按垃圾桶會直接刪除，10 秒內可在通知按「復原」，清點結果會一起回來。
- 「課表 → 瀏覽動作資料庫」提供 31 個內建動作，可搜尋名稱／肌群、篩選動作模式及廠區器材，查看器材與替代動作。資料說明見 [docs/exercises.md](docs/exercises.md)。

## Cloudflare 變數與機密

Worker 執行期變數由 **Workers & Pages → RepRoute → Settings → Variables and Secrets** 管理。`wrangler.jsonc` 使用 `keep_vars: true`，並不再宣告 `AUTH_*` 的值，部署時保留後台一般變數；Worker Secrets 也不寫入版本控制。未來不要在 `vars` 加入後台管理的同名設定，否則明確宣告的值仍可能覆蓋後台。

- `AUTH_ISSUER`、`AUTH_JWKS_URL`、`AUTH_AUDIENCE`、`AUTH_TOKEN_HEADER`：保護 `/api/me` 的執行期設定。缺少時仍拒絕存取，不因移除設定檔值而公開 API。
- `GOOGLE_WEB_CLIENT_ID`：公開 Client ID，可用一般變數；Google Drive 連接時透過公開的 `/api/drive-config` 讀取此值；Google Cloud 需啟用 Drive API，並將 App 的來源加入 OAuth 用戶端的核准 JavaScript 來源。
- `GOOGLE_WEB_CLIENT_SECRET`：若另有後端用途才需要，以 Secret 保存；目前瀏覽器授權流程不需要。不得加上前端公開前綴或放進 Quasar 的公開 build env。
- 本機可複製 `.dev.vars.example` 為 `.dev.vars`，自行填入設定；`.dev.vars` 保持忽略，不提交。

`keep_vars` 保留的是 Worker 的一般執行期變數，不代表前端自動取得設定，也不替代 Cloudflare Builds 的建置變數設定；D1、Service Binding 等仍依部署設定管理。此變更不讀取、不改寫後台實際值，也不執行遠端部署。

## 流程圖

### 請求怎麼走

只有 `/api/*` 會進到 Hono，其他請求直接回傳打包好的前端檔案。App 載入後，畫面與資料都在瀏覽器裡處理。

```mermaid
flowchart LR
  B["手機瀏覽器"] -->|"/api/*"| H["Hono<br/>worker/index.ts"]
  B -->|"其他路徑"| S["靜態檔<br/>dist/pwa"]
  S --> V["Vue App<br/>在瀏覽器執行"]
  V <--> I[("IndexedDB")]
  H -. "之後" .-> D[("Cloudflare D1")]
```

### 前端程式分層

由上往下呼叫，下層不認識上層。review 時可以一層一層看。

```mermaid
flowchart TD
  P["pages/<br/>頁面：只負責組裝"] --> C["components/<br/>小組件：顯示與發出事件"]
  P --> U["composables/<br/>狀態：載入、修改、篩選"]
  U --> L["utils/<br/>純函式：計算規則"]
  U --> R["db/gyms.ts<br/>資料存取"]
  R --> I[("IndexedDB")]
  C --> L
```

### 器材清點：按下「＋」之後

```mermaid
sequenceDiagram
  actor User as 使用者
  participant Row as EquipmentRow<br/>（CountStepper）
  participant Group as EquipmentCategoryGroup
  participant Page as GymInventoryPage
  participant State as useGymInventory
  participant Rule as utils/inventory
  participant DB as db/gyms.ts

  User->>Row: 按「＋」
  Row->>Group: update:count（新數量）
  Group->>Page: setCount（器材 id, 新數量）
  Page->>State: setCount(器材 id, 數量)
  State->>Rule: withCount() 產生新的清點結果
  Rule-->>State: 新 inventory
  State->>State: 換上新的 gym，畫面立即更新
  State->>DB: saveGym(gym)
  DB->>DB: 寫入 IndexedDB
```

## 專案結構

```
.devcontainer/      Codespaces 開發環境設定
src/
  pages/            頁面，只負責把組件和 composable 組起來
  components/
    common/         通用小組件（數量加減器、空狀態）
    layout/         標題列、底部分頁
    gym/            廠區清單的組件
    inventory/      器材清點的組件
  composables/      頁面狀態與操作（useGymList、useGymInventory…）
  utils/            純函式（清點規則、匯出 JSON）
  db/               IndexedDB 定義與資料存取
  data/             讀取器材主清單
  types/            資料型別
  router/           路由
src-pwa/            PWA manifest 與 Service Worker 設定
worker/             Hono API（/api/*）
data/               器材主清單 JSON
docs/               需求文件
wrangler.jsonc      Cloudflare Worker 設定（靜態檔 + API）
```

## License

[MIT](LICENSE)

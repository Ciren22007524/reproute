# RepRoute 進度與交接

> 更新：2026-12-10。每次工作告一段落時更新這份文件；新的 session 先讀這份和 `AGENTS.md`（Claude Code 與 Codex 共用的規則）。

**目前已合併：廠區器材清點、JSON 匯出／匯入、動作資料庫、雙模式課表、免登入訓練紀錄（PR #12）與完整備份還原（PR #13）。v0.2 器材被占用一鍵處理已合併（PR #19）。** 正式部署結果尚未確認。登入串接 PR #8 已關閉（見「下一步 1」）。

## 進行中

開始工作時加一列，合併前移除，避免 Claude Code 與 Codex 同時做同一件事（規則見 `AGENTS.md`「多個 AI 工具一起開發」）。

| 分支                            | 工具  | 在做什麼                                                 |
| ------------------------------- | ----- | -------------------------------------------------------- |
| feature-substitute-ranking      | Codex | 加權相似度與本機替換紀錄排序（PR #20）                   |
| feature-training-tools          | Codex | 重量建議、休息計時、自動排課、趨勢、Drive 備份、占用時段 |
| feature-custom-exercises        | Codex | 自訂動作、器材組合、課表與備份                           |
| feature-training-progression    | Codex | 漸進加重與訓練趨勢停滯提示                               |
| feature-repeat-workout-set      | Codex | 沿用同動作最近已完成組的數值                             |
| feature-adjust-workout-sets     | Codex | 訓練中新增組數並移除空白組                               |
| feature-plan-rotation           | Codex | 依完成紀錄預選多日課表下一堂                             |
| feature-manage-custom-exercises | Codex | 編輯、封存與恢復自訂動作                                 |
| feature-personal-records        | Codex | 在訓練詳情顯示個人紀錄                                   |
| feature-quick-workouts          | Codex | 臨時開練、追加動作與轉存單堂課表                         |
| feature-cross-gym-workouts      | Codex | 跨廠區開練前器材預覽與替換                               |

## 部署狀態

| 項目            | 狀態                                                                                                  |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| 正式網址        | `https://reproute.ciren22007524.workers.dev`                                                          |
| 自動部署        | Cloudflare Workers Builds 連接本 repo，合併到 `main` 就部署                                           |
| 登入            | Cloudflare Access（Google 登入，Scope All traffic，policy `only-me`）                                 |
| `main` 分支保護 | 需要 PR、禁止 force push 與刪除、approvals 0                                                          |
| PR 預覽建置     | 每個 PR 的 Workers Builds 都失敗（只改文件的 PR 也一樣），原因尚未取得；程式檢查以 CI 的 `check` 為準 |
| 開發環境        | `.devcontainer/` 支援 GitHub Codespaces                                                               |
| CI              | GitHub Actions（`.github/workflows/ci.yml`）：PR 與 `main` 跑全部檢查                                 |

## 已完成

| 項目       | 說明                                                                                  | 位置                                              |
| ---------- | ------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 專案骨架   | Quasar PWA + Hono Worker；ESLint、Prettier、Vitest                                    | —                                                 |
| 器材主清單 | 72 項，7 個分類                                                                       | `data/equipment-catalog.json`                     |
| 廠區清點   | 新增廠區、逐項記數量、啞鈴等記最重重量、搜尋、只顯示已勾選、匯出 JSON；存在 IndexedDB | `src/pages/Gym*.vue`、`src/components/inventory/` |
| 登入驗證   | Worker 驗證 Access 的 JWT（簽章、iss、aud、exp），`GET /api/me`；14 個測試            | `worker/auth/`、`worker/app.ts`                   |
| 帳號選單   | 右上角顯示登入的 email 與狀態                                                         | `src/components/layout/AccountMenu.vue`           |
| 其他分頁   | 今日訓練、紀錄為預告；課表提供動作資料庫與單堂／多日編輯；今日訓練與紀錄待開發        | `src/pages/`                                      |

JSON 備份還原已合併（PR #9）；動作資料庫本機整合驗證共 46 個測試、型別、lint、格式與 PWA 建置通過，Chromium 390 × 844 實測搜尋、廠區／模式篩選、替代動作與載入後離線查詢，無頁面例外。正式部署尚未驗收。

## 下一步

README 已加入「路線圖」（2026-12-01），列出已完成與規劃中的功能；功能狀態改變時一併更新。

### 1. 本機優先，雲端按功能授權（2026-11-04 定案）

本機清點、課表與訓練紀錄免登入；不再先切換全站登入，也不等待 D1。Google Drive 需獨立檔案授權；iCloud Drive 先以系統檔案選擇器備份；自家雲端服務才透過 auth-service。

PR #8（舊版登入串接）已於 2026-11-30 關閉：它呼叫 auth-service 已移除的 `/authorize`、`/token`、`/logout`。之後依 auth-service 的 `docs/reproute-integration.md` 以標準 OIDC 重做。既有 `/api/me` 仍維持 JWT 驗證，但 App 啟動不再呼叫它。正式 Cloudflare Access 設定未由程式變更：若正式站仍受 Access 保護，需使用者在後台調整，程式本身已不要求本機登入。

### 2. 之後的功能（依 `docs/requirements.md` 開發階段）

- JSON 匯入：PR #9 已合併至 `main`，正式部署尚未確認；匯入前預覽與驗證，一律新增副本、不覆蓋既有廠區。手機實測確認重複匯入、重新整理保存與匯出往返。
- 動作資料庫：PR #10 已合併，包含 21 個內建動作、動作模式／肌群搜尋、廠區器材篩選與同模式替代動作。資料規則與來源見 `docs/exercises.md`。
- 手動建課表：使用者已定案兩種模式都支援、建立時自行選擇。PR #11 已完成單堂／多日編輯、目標、排序與本機儲存，詳見 `docs/plans.md`。60 個測試及手機、雙分頁、儲存失敗與桌面拖曳實測通過，合併後可使用。
- 本機訓練：PR #12 已實作開始、儲存各組重量／次數／秒數／RIR／RPE、接續、結束與歷史快照，75 個測試與手機完整流程、雙分頁及儲存失敗測試通過。已合併（PR #12）。
- 完整資料 JSON 備份／還原：已合併（PR #13），格式見 `docs/backup.md`；Google Drive 授權與備份待設定。
- v0.2 器材被占用（PR #19）：每個需要器材的動作有「器材被占用」按鈕，一鍵由 App 自動往後排（先做不同肌群）或在最後一個動作時換成替代動作，可復原；歷史顯示原本的動作。規則與限制見 `docs/workouts.md`。108 個測試及 iPhone 13 尺寸實測往後排、復原、替換、重新整理保存通過。
- v0.3 重量建議、組間休息計時、訓練趨勢，以及自動排課、Drive 備份、占用時段回顧已實作於功能分支，待合併與正式驗收。操作見 `docs/training-tools.md`。

## 待處理

- 雲端連接待提供 Google Drive Web OAuth Client ID 與核准來源；不向使用者索取機密。
- 完整備份涵蓋課表、訓練與廠區；89 個測試及手機驗證通過，交易失敗可整份回滾，匯入新增副本而不覆蓋原資料。格式與限制見 `docs/backup.md`。

- PR 預覽建置失敗（見上表），需要使用者改 Cloudflare 的 Preview command
- PWA 加到主畫面：已加 `useCredentialsForManifestTag`，使用者尚未實測

## 文件說明

- `docs/requirements.md` 的「登入與使用者」寫的是 Access 方案，**已由 auth-service 取代**（見 `docs/decisions.md`）
- `docs/auth-service.md` 是登入服務的早期設計，**以 `auth-service` repo 的 `docs/design.md` 為準**

## 部署變數保留（2026-11-04）

已合併（PR #14，2026-11-30）：`keep_vars: true` 搭配移除設定檔內的 `AUTH_*` 值，避免後續部署刪除後台一般變數或以舊值覆寫。同名設定不得再次寫入 `vars`。本機採 `.dev.vars`，缺少驗證值仍 fail closed。型別、lint、60 個測試、PWA build 與 Wrangler deploy dry-run 通過；未操作後台值、未遠端部署。Google Web Client Secret 不進前端，也不是目前瀏覽器 Drive 授權所需設定。

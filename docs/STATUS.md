# RepRoute 進度與交接

> 更新：2026-12-24。每次工作告一段落時更新這份文件；新的 session 先讀這份和 `AGENTS.md`（Claude Code 與 Codex 共用的規則）。

**README 路線圖上的功能都已合併到 `main`。** 本機功能完整可用、免登入；自家雲端登入與雲端備份的程式已完成，等使用者在 auth-service 與 Cloudflare 完成設定才會啟用（見「待使用者操作」）。

## 進行中

開始工作時加一列，合併前移除，避免 Claude Code 與 Codex 同時做同一件事（規則見 `AGENTS.md`「多個 AI 工具一起開發」）。

| 分支                        | 工具  | 在做什麼             |
| --------------------------- | ----- | -------------------- |
| feature-training-principles | Codex | 課表頁的重訓入門說明 |

## 部署狀態

| 項目            | 狀態                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------- |
| 正式網址        | `https://reproute.ciren22007524.workers.dev`                                                       |
| 部署            | Cloudflare Workers Builds 連接本 repo，`main` 的建置成功；PR 預覽建置已在 Cloudflare 關閉          |
| 登入            | 選用：右上選單「登入自家雲端」走 auth-service OIDC；設定 `AUTH_*` 前不顯示（見 README）            |
| 雲端備份        | `/api/backup` 存 D1；`wrangler.jsonc` 的 `d1_databases` 仍是註解，沒綁定時回 503                   |
| `main` 分支保護 | 需要 PR、禁止 force push 與刪除、approvals 0                                                       |
| 開發環境        | `.devcontainer/` 支援 GitHub Codespaces                                                            |
| CI              | GitHub Actions（`.github/workflows/ci.yml`）：PR 與 `main` 跑 typecheck、lint、format、test、build |

## 功能與文件

| 功能                                                                                   | 操作與規則                            |
| -------------------------------------------------------------------------------------- | ------------------------------------- |
| 廠區器材清點、單一廠區 JSON 匯出／匯入                                                 | README、`data/equipment-catalog.json` |
| 動作資料庫（31 個內建動作、自訂動作）                                                  | `docs/exercises.md`                   |
| 單堂／多日課表、內建 A／B／C、依廠區自動排課、課表輪替                                 | `docs/plans.md`                       |
| 訓練紀錄、快速開練、加減組、個人紀錄、訓練中螢幕保持亮著                               | `docs/workouts.md`                    |
| 器材被占用：一鍵往後排或換成替代動作                                                   | `docs/workouts.md`                    |
| 訓練中一鍵完成本組、輸入自動儲存、自動捲到下一組、做完的動作自動收合                   | `docs/workouts.md`                    |
| 選了動作就加入或開練，可搜尋肌群，只列廠區做得到的                                     | `docs/workouts.md`                    |
| 修正已完成紀錄中打錯的重量、次數與 RIR／RPE                                            | `docs/workouts.md`                    |
| 還沒有課表時，今日訓練一鍵加入 A／B／C 全身課表並開始                                  | `docs/workouts.md`                    |
| 忘記按結束的訓練自動保存                                                               | `docs/workouts.md`                    |
| 預選最近使用的廠區、改重量時帶到後面的組、RIR／RPE 有在記才顯示                        | `docs/workouts.md`                    |
| 建議重量（依拿得到的級距）與自動帶入、停滯減量、變化式輪替                             | `docs/training-tools.md`              |
| 組間休息（依動作自動決定秒數，切換分頁或重新整理不中斷）、訓練趨勢、占用時段、熱量估算 | `docs/training-tools.md`              |
| 槓鈴槓片計算、熱身組建議                                                               | `docs/training-tools.md`              |
| 本週摘要、各部位組數與連續訓練週數                                                     | `docs/workouts.md`                    |
| 刪除紀錄、課表、訓練日、課表動作、廠區，結束或放棄訓練後可復原                         | `docs/workouts.md`、`docs/plans.md`   |
| 完整備份：下載、Google Drive、自家雲端；超過 7 天沒備份時提醒                          | `docs/backup.md`                      |
| 新版部署後提示重新整理、舊程式檔失效時自動重新載入                                     | README「更新到新版」                  |
| 自家雲端登入（auth-service OIDC）                                                      | README「自家雲端登入」                |

已做的決定與原因見 `docs/decisions.md`；操作原則是「無腦」：一個按鈕直接完成，誤按用「復原」。

## 待使用者操作

| 項目              | 做法                                                                                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 自家雲端登入      | auth-service 註冊純前端 client，Cloudflare 設定 `AUTH_*`（README「自家雲端登入」）                                                                                |
| 雲端備份 D1       | 建立 D1 `reproute`，提供 Database ID 填進 `wrangler.jsonc`，執行 `pnpm db:migrate`（使用者決定先不接）                                                            |
| Google Drive 備份 | Google Cloud 建立 Web OAuth Client，Cloudflare 設定 `GOOGLE_WEB_CLIENT_ID`（`docs/training-tools.md`）                                                            |
| 正式站 Access     | 若正式網域仍套用 Cloudflare Access，需在 Zero Trust 後台調整，App 本身已不要求登入                                                                                |
| PWA 加到主畫面    | 已加 `useCredentialsForManifestTag`，尚未在手機實測                                                                                                               |
| 真機確認          | 休息結束震動（Android Chrome）、訓練中螢幕保持亮著（iOS Safari 16.4 以上、Android Chrome）；完成一組後自動捲到下一組；下一次部署後確認出現「RepRoute 已更新」通知 |

## 之後可以做

- 逐筆雙向同步（目前雲端只存整份備份，見 `docs/decisions.md` 2026-12-22）
- 訓練回顧接 LLM（需求 F9 的延伸；需要 API key 放 Workers Secrets）

## 文件說明

- `docs/requirements.md` 的 Cloudflare Access 登入規劃**已由 auth-service 取代**，該段保留作為歷史紀錄
- `docs/auth-service.md` 是登入服務的早期設計，**以 `auth-service` repo 的 `docs/design.md` 為準**
- 部署變數：`wrangler.jsonc` 用 `keep_vars: true`，不在 `vars` 宣告 `AUTH_*` 等值，部署才不會覆蓋後台設定；本機用 `.dev.vars`

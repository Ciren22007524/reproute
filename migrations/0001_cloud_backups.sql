-- 每位使用者一份雲端備份（RepRoute 完整備份 JSON），以登入的 sub 區分
CREATE TABLE IF NOT EXISTS cloud_backups (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  size INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

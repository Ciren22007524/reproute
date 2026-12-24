import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Worker API、前端純函式與資料存取共用 Node 測試環境；資料存取用 fake-indexeddb 模擬瀏覽器資料庫。
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['worker/**/*.test.ts', 'src/utils/**/*.test.ts', 'src/db/**/*.test.ts'],
    environment: 'node',
  },
});

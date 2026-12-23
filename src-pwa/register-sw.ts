/**
 * 註冊 Service Worker。新版部署後提示一行並提供「重新整理」，不自動重整，
 * 避免訓練中還沒儲存的輸入被清掉；App 長時間開著時每小時檢查一次新版。
 */
import { register } from 'register-service-worker';
import { Notify } from 'quasar';

const UPDATE_CHECK_MS = 60 * 60 * 1000;

register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  ready(registration) {
    setInterval(() => {
      void registration.update().catch(() => undefined);
    }, UPDATE_CHECK_MS);
  },

  updated() {
    Notify.create({
      type: 'info',
      message: 'RepRoute 已更新，重新整理後使用新版',
      timeout: 0,
      actions: [
        { label: '重新整理', color: 'white', handler: () => window.location.reload() },
        { icon: 'close', color: 'white', 'aria-label': '關閉' },
      ],
    });
  },

  error(error) {
    console.warn('Service worker registration failed:', error.message);
  },
});

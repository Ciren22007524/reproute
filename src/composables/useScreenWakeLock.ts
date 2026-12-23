/**
 * 訓練進行中讓螢幕保持亮著，組間不必一直解鎖手機。
 * 瀏覽器在切到背景時會自動釋放，回到前景時再要一次；不支援或被拒絕（例如省電模式）就略過。
 */
import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue';

/** active 為 true 且頁面在前景時保持螢幕亮著。 */
export function useScreenWakeLock(active: Readonly<Ref<boolean>>) {
  let sentinel: WakeLockSentinel | null = null;
  let requesting = false;
  let unmounted = false;

  async function acquire() {
    if (!('wakeLock' in navigator) || sentinel || requesting) return;
    if (!active.value || document.visibilityState !== 'visible') return;
    requesting = true;
    try {
      const next = await navigator.wakeLock.request('screen');
      // 等待期間訓練已結束或頁面已離開，就立刻放掉
      if (!active.value || unmounted) await next.release();
      else {
        sentinel = next;
        next.addEventListener('release', () => {
          if (sentinel === next) sentinel = null;
        });
      }
    } catch (error) {
      console.warn('Screen wake lock unavailable:', error instanceof Error ? error.name : error);
    } finally {
      requesting = false;
    }
  }

  async function release() {
    const current = sentinel;
    sentinel = null;
    await current?.release().catch(() => undefined);
  }

  const onVisibility = () => void acquire();
  watch(active, (value) => void (value ? acquire() : release()));
  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibility);
    void acquire();
  });
  onBeforeUnmount(() => {
    unmounted = true;
    document.removeEventListener('visibilitychange', onVisibility);
    void release();
  });
}

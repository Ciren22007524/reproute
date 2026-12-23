/** 組間倒數以截止時間校正瀏覽器背景計時器的延遲。 */
import { onBeforeUnmount, onMounted, ref } from 'vue';

/** 完成一組後依動作開始倒數（秒數見 utils/restTime.ts），可提前結束；時間到時震動提醒。 */
export function useRestTimer() {
  const seconds = ref(0);
  let deadline = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  function stop() {
    clearInterval(timer);
    deadline = 0;
    seconds.value = 0;
  }
  function tick() {
    if (!deadline) return;
    seconds.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (seconds.value) return;
    stop();
    // 手機放口袋也知道休息結束；不支援震動的瀏覽器（例如 iOS Safari）直接略過
    navigator.vibrate?.([200, 100, 200]);
  }
  /** 開始倒數指定秒數。 */
  function start(duration: number) {
    stop();
    deadline = Date.now() + duration * 1000;
    tick();
    timer = setInterval(tick, 250);
  }
  onMounted(() => document.addEventListener('visibilitychange', tick));
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', tick);
    stop();
  });
  return { seconds, start, stop };
}

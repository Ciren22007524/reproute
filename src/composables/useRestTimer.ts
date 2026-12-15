/** 組間倒數以截止時間校正瀏覽器背景計時器的延遲。 */
import { onBeforeUnmount, onMounted, ref } from 'vue';

/** 完成一組後開始 90 秒倒數，可提前結束。 */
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
    seconds.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!seconds.value) stop();
  }
  function start() {
    stop();
    deadline = Date.now() + 90_000;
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

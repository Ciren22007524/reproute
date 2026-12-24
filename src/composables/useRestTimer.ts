/** 組間倒數以截止時間校正瀏覽器背景計時器的延遲。 */
import { readonly, ref } from 'vue';

// 狀態放在模組層：休息時切到課表或紀錄頁再回來，倒數要繼續，時間到也要照樣震動
const seconds = ref(0);
let owner: string | null = null;
let deadline = 0;
let timer: ReturnType<typeof setInterval> | undefined;

function stop() {
  clearInterval(timer);
  document.removeEventListener('visibilitychange', tick);
  owner = null;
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

/** 開始倒數指定秒數；workoutId 是這次休息所屬的訓練。 */
function start(duration: number, workoutId: string) {
  stop();
  owner = workoutId;
  deadline = Date.now() + duration * 1000;
  document.addEventListener('visibilitychange', tick);
  timer = setInterval(tick, 250);
  tick();
}

/** 目前的訓練不是倒數所屬的那一堂（結束、放棄或換一堂）時停止。 */
function keepFor(workoutId: string | undefined) {
  if (owner !== null && owner !== workoutId) stop();
}

/** 完成一組後依動作開始倒數（秒數見 utils/restTime.ts），可提前結束；時間到時震動提醒。 */
export function useRestTimer() {
  return { seconds: readonly(seconds), start, stop, keepFor };
}

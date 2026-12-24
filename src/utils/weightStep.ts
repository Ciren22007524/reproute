/** 把計算出的重量換成健身房拿得到的重量，避免建議 20.5 kg 這種不存在的重量。 */

/** 是否為級距的倍數；用容許誤差避免浮點數問題。 */
function isMultiple(weight: number, step: number): boolean {
  const ratio = weight / step;
  return Math.abs(ratio - Math.round(ratio)) < 1e-6;
}

/**
 * 從做過的重量推測級距：只符合 2 kg 的重量（例如 22、24）較多時用 2，其他用 2.5。
 * 輕重量（不到 10 kg）一次加 2.5 太多，用 1；但用過 7.5 這種重量就代表級距是 2.5。
 * @param weight 目前的重量
 * @param used 同廠區、同動作做過的重量
 */
export function weightStep(weight: number, used: readonly number[]): number {
  const weights = [...new Set(used)];
  const byTwo = weights.filter((item) => isMultiple(item, 2) && !isMultiple(item, 2.5)).length;
  const byTwoHalf = weights.filter((item) => isMultiple(item, 2.5) && !isMultiple(item, 2)).length;
  if (byTwoHalf > byTwo) return 2.5;
  if (weight < 10) return 1;
  return byTwo > byTwoHalf ? 2 : 2.5;
}

/** 比目前重一級的重量。 */
export function nextWeight(weight: number, step: number): number {
  return (Math.floor(weight / step + 1e-6) + 1) * step;
}

/** 不超過指定值的最重一級。 */
export function floorWeight(weight: number, step: number): number {
  return Math.floor(weight / step + 1e-6) * step;
}

/** 最接近的一級。 */
export function nearestWeight(weight: number, step: number): number {
  return Math.round(weight / step) * step;
}

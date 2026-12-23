/**
 * 槓鈴動作的熱身組建議：依第一組的工作重量排出漸進的熱身，只顯示、不記錄。
 * 重量取 2.5 kg 的倍數（每邊 1.25 kg），掛得出來。
 */
import { BAR_KG } from './plates';

/** 工作重量至少這麼重才建議熱身（kg）；更輕時空槓暖身就夠。 */
export const WARMUP_MIN_KG = 40;

/** 工作重量達到這個值（kg）時多一組 85% × 1。 */
const HEAVY_KG = 100;

/** 一組熱身。 */
export interface WarmupSet {
  /** 重量（kg）。 */
  weightKg: number;
  /** 次數。 */
  reps: number;
}

/** 依工作重量排熱身組；太輕或沒有重量時回傳空陣列。 */
export function warmupSets(workKg: number | null): WarmupSet[] {
  if (workKg === null || !Number.isFinite(workKg) || workKg < WARMUP_MIN_KG) return [];
  const steps: Array<[ratio: number, reps: number]> = [
    [0.5, 5],
    [0.7, 3],
  ];
  if (workKg >= HEAVY_KG) steps.push([0.85, 1]);
  const sets: WarmupSet[] = [{ weightKg: BAR_KG, reps: 10 }];
  for (const [ratio, reps] of steps) {
    const weightKg = Math.floor((workKg * ratio) / 2.5) * 2.5;
    const last = sets[sets.length - 1];
    // 跳過和上一組一樣重、或已經接近工作重量的組
    if (!last || weightKg <= last.weightKg || weightKg >= workKg) continue;
    sets.push({ weightKg, reps });
  }
  return sets;
}

/** 顯示用的一行文字，例如「熱身：空槓 × 10、40 kg × 5、57.5 kg × 3」；不適用時回傳空字串。 */
export function warmupHint(workKg: number | null): string {
  const sets = warmupSets(workKg);
  if (!sets.length) return '';
  const parts = sets.map(({ weightKg, reps }) =>
    weightKg === BAR_KG ? `空槓 × ${reps}` : `${weightKg} kg × ${reps}`,
  );
  return `熱身：${parts.join('、')}`;
}

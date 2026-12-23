/**
 * 槓鈴槓片計算：輸入總重量，算出每邊要掛哪些槓片，組間不用心算。
 * 以 20 kg 奧林匹克槓與常見的公斤槓片計算。
 */
import type { Exercise } from '@/types/exercise';

/** 奧林匹克槓重量（kg）。 */
export const BAR_KG = 20;

/** 常見槓片（kg），由重到輕。 */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

/** 每邊的槓片與湊不到的差額。 */
export interface PlateLoading {
  /** 每邊由重到輕的槓片。 */
  perSide: number[];
  /** 總重量湊不到的差額（kg），0 表示剛好。 */
  shortKg: number;
}

/** 是否每種做法都要用奧林匹克槓加槓片（才顯示槓片計算）。 */
export function usesBarbellPlates(exercise: Exercise | undefined): boolean {
  return (
    !!exercise &&
    exercise.equipment.length > 0 &&
    exercise.equipment.every(
      (group) => group.includes('olympic-barbell') && group.includes('weight-plate'),
    )
  );
}

/** 依總重量算每邊槓片；少於空槓或不是數字時回傳 null。 */
export function plateLoading(totalKg: number | null): PlateLoading | null {
  if (totalKg === null || !Number.isFinite(totalKg) || totalKg < BAR_KG) return null;
  // 以 0.01 kg 為單位計算，避免 2.5、1.25 的浮點誤差
  let remaining = Math.round(((totalKg - BAR_KG) / 2) * 100);
  const perSide: number[] = [];
  for (const plate of PLATES_KG) {
    const unit = Math.round(plate * 100);
    while (remaining >= unit) {
      perSide.push(plate);
      remaining -= unit;
    }
  }
  return { perSide, shortKg: (remaining * 2) / 100 };
}

/** 顯示用的一行文字，例如「每邊 20 + 10 + 2.5」；不適用時回傳空字串。 */
export function plateHint(totalKg: number | null): string {
  const loading = plateLoading(totalKg);
  if (!loading) return '';
  const plates = loading.perSide.length ? `每邊 ${loading.perSide.join(' + ')}` : '空槓';
  return loading.shortKg > 0 ? `${plates}（差 ${loading.shortKg} kg）` : plates;
}

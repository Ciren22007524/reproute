/** 訓練中每個動作的提示：要點、建議重量、熱身、槓片，以及要不要顯示 RIR／RPE。 */
import { computed, type Ref } from 'vue';
import type { Exercise } from '@/types/exercise';
import type { Workout } from '@/types/workout';
import { formCue } from '@/utils/formCues';
import { usesBarbellPlates } from '@/utils/plates';
import { tooLightHint, weightSuggestion } from '@/utils/trainingInsights';
import { warmupHint } from '@/utils/warmup';
import { tracksEffort } from '@/utils/workouts';

/** 依進行中的訓練與歷史紀錄計算提示，不改動資料。 */
export function useWorkoutHints(
  workout: Readonly<Ref<Workout | null>>,
  history: Readonly<Ref<Workout[]>>,
  catalogById: Readonly<Ref<Map<string, Exercise>>>,
) {
  /** 用槓鈴加槓片的動作列，顯示每邊槓片。 */
  const plateRowIds = computed(
    () =>
      new Set(
        (workout.value?.exercises ?? [])
          .filter((row) => usesBarbellPlates(catalogById.value.get(row.exerciseId)))
          .map((row) => row.id),
      ),
  );
  /** 每個動作一行的姿勢與節奏要點。 */
  const cues = computed(() =>
    Object.fromEntries(
      (workout.value?.exercises ?? []).map((row) => [
        row.id,
        formCue(catalogById.value.get(row.exerciseId)),
      ]),
    ),
  );
  /** 槓鈴動作還沒開始做時，依第一組重量建議熱身。 */
  const warmups = computed(() =>
    Object.fromEntries(
      (workout.value?.exercises ?? [])
        .filter((row) => plateRowIds.value.has(row.id) && !row.sets.some((set) => set.completed))
        .map((row) => [row.id, warmupHint(row.sets[0]?.weightKg ?? null)]),
    ),
  );
  /** 上一組太輕時的提醒，休息列與動作上方都會顯示。 */
  const lightHints = computed(() =>
    Object.fromEntries(
      (workout.value?.exercises ?? []).map((row) => [
        row.id,
        tooLightHint(row, history.value, workout.value?.gymId ?? null),
      ]),
    ),
  );
  const suggestions = computed(() =>
    Object.fromEntries(
      (workout.value?.exercises ?? []).map((row) => {
        const exercise = catalogById.value.get(row.exerciseId);
        const loaded = exercise?.equipment.some((group) => group.length > 0);
        return [
          row.id,
          loaded
            ? lightHints.value[row.id] ||
              weightSuggestion(row, history.value, workout.value?.gymId ?? null) ||
              (row.targetUnit === 'reps' && !row.sets[0]?.completed ? '可先用輕重量試做一組' : '')
            : '',
        ];
      }),
    ),
  );
  /** 本堂或最近幾堂有記 RIR／RPE。 */
  const trackEffort = computed(() =>
    tracksEffort(workout.value ? [workout.value, ...history.value] : history.value),
  );
  return { plateRowIds, cues, warmups, lightHints, suggestions, trackEffort };
}

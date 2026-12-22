/** 體重設定與訓練熱量粗估；體重只需輸入一次，之後每堂訓練自動估算。 */
import { computed, ref, type Ref } from 'vue';
import { useQuasar } from 'quasar';
import { getBodyWeight, setBodyWeight } from '@/db/profile';
import type { Workout } from '@/types/workout';
import { BODY_WEIGHT_RANGE, estimateCalories } from '@/utils/calories';

/** 依目前的訓練計算熱量，並提供輸入體重的對話框。 */
export function useBodyWeight(workout: Ref<Workout | null | undefined>) {
  const $q = useQuasar();
  const bodyWeight = ref(getBodyWeight());
  const calories = computed(() =>
    workout.value ? estimateCalories(workout.value, bodyWeight.value) : null,
  );

  function editBodyWeight() {
    $q.dialog({
      title: '體重',
      message: `用來粗估訓練熱量，只存在這台裝置（${BODY_WEIGHT_RANGE.min}–${BODY_WEIGHT_RANGE.max} kg）。`,
      prompt: {
        model: bodyWeight.value === null ? '' : String(bodyWeight.value),
        type: 'number',
        inputmode: 'decimal',
        label: '體重（kg）',
      },
      cancel: true,
    }).onOk((value: string) => {
      const kg = Number(value);
      if (setBodyWeight(kg)) bodyWeight.value = kg;
      else
        $q.notify({
          type: 'negative',
          message: `請輸入 ${BODY_WEIGHT_RANGE.min}–${BODY_WEIGHT_RANGE.max} kg，或確認瀏覽器允許儲存資料`,
        });
    });
  }

  return { bodyWeight, calories, editBodyWeight };
}

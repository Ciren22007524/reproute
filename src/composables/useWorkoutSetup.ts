/** 開始訓練前的選擇：課表、訓練日、廠區，以及依器材預覽替換。 */
import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import type { Gym } from '@/types/domain';
import type { Exercise } from '@/types/exercise';
import type { TrainingPlan } from '@/types/plan';
import type { Workout } from '@/types/workout';
import { gymAdjustments } from '@/utils/gymAdjustments';
import { knownInventory } from '@/utils/inventory';
import { nextPlanDay } from '@/utils/planRotation';

/** 選項由呼叫端載入後放進 plans 與 gyms；換課表時自動選下一個訓練日。 */
export function useWorkoutSetup(
  history: Readonly<Ref<Workout[]>>,
  catalogById: Readonly<Ref<Map<string, Exercise>>>,
) {
  const plans = shallowRef<TrainingPlan[]>([]);
  const gyms = shallowRef<Gym[]>([]);
  const planId = ref<string | null>(null);
  const dayId = ref<string | null>(null);
  const gymId = ref<string | null>(null);
  const planOptions = computed(() =>
    plans.value.map((item) => ({
      label: `${item.name}（${item.mode === 'single' ? '單堂' : '多日'}）`,
      value: item.id,
    })),
  );
  const selectedPlan = computed(() => plans.value.find((item) => item.id === planId.value));
  const selectedDay = computed(() =>
    selectedPlan.value?.days.find((item) => item.id === dayId.value),
  );
  const selectedGym = computed(() => gyms.value.find((item) => item.id === gymId.value));
  /** 選取廠區的器材；沒選或還沒清點過時為 undefined。 */
  const selectedInventory = computed(() => knownInventory(selectedGym.value?.inventory));
  const dayOptions = computed(
    () => selectedPlan.value?.days.map((day) => ({ label: day.name, value: day.id })) ?? [],
  );
  const adjustments = computed(() =>
    selectedDay.value && selectedGym.value
      ? gymAdjustments(selectedDay.value, catalogById.value, selectedGym.value.inventory)
      : [],
  );
  const startLabel = computed(() =>
    adjustments.value.some((item) => item.replacement)
      ? '套用替換並開始'
      : adjustments.value.length
        ? '保留原動作並開始'
        : '開始訓練',
  );
  const rotation = computed(() =>
    selectedPlan.value ? nextPlanDay(selectedPlan.value, history.value) : undefined,
  );
  const rotationHint = computed(() => {
    const suggested = rotation.value?.day;
    const previous = rotation.value?.previous;
    return suggested && previous
      ? `上次完成「${previous.name}」，下一堂建議「${suggested.name}」`
      : '';
  });
  const gymOptions = computed(() => gyms.value.map((gym) => ({ label: gym.name, value: gym.id })));
  watch(planId, () => {
    dayId.value = rotation.value?.day?.id ?? null;
  });
  return {
    plans,
    gyms,
    planId,
    dayId,
    gymId,
    selectedPlan,
    selectedDay,
    selectedGym,
    rotation,
    selectedInventory,
    planOptions,
    dayOptions,
    rotationHint,
    gymOptions,
    adjustments,
    startLabel,
  };
}

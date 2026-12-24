<!-- 提供單一動作趨勢與廠區占用時段回顧。 -->
<template>
  <q-expansion-item label="訓練趨勢" icon="insights" class="q-mb-sm">
    <q-select
      v-model="exerciseId"
      :options="exerciseOptions"
      emit-value
      map-options
      label="選擇動作"
      outlined
      class="q-mb-sm"
    />
    <q-banner v-if="plateau" class="q-mb-sm bg-amber-1 text-dark">
      最近三堂可比較的訓練，估算 1RM 未高於之前一堂。可先檢查休息、組數與動作品質。
    </q-banner>
    <q-list v-if="trend.length" separator>
      <q-item v-for="(point, index) in trend" :key="index">
        <q-item-section>
          <q-item-label>{{ point.weight }} kg × {{ point.reps }} 次</q-item-label>
          <q-item-label caption
            >{{ new Date(point.date).toLocaleDateString('zh-TW') }}
            {{ point.estimate === null ? '' : `・估算 1RM ${point.estimate.toFixed(1)} kg` }}
          </q-item-label>
          <q-linear-progress
            v-if="point.estimate !== null"
            :value="point.estimate / maxEstimate"
            class="q-mt-xs"
          />
        </q-item-section>
      </q-item>
    </q-list>
    <p v-else-if="exerciseId" class="q-pa-sm">這個動作還沒有已完成的負重組。</p>
  </q-expansion-item>
  <q-expansion-item
    v-if="gymOptions.length"
    label="廠區器材占用時段"
    icon="schedule"
    class="q-mb-sm"
  >
    <q-select
      v-model="gymId"
      :options="gymOptions"
      emit-value
      map-options
      label="選擇廠區"
      outlined
      class="q-mb-sm"
    />
    <p v-if="quieter" class="q-pa-sm">
      可優先試試 {{ hours(quieter.hour) }}，你在這個時段的占用回報比例最低。
    </p>
    <p v-else-if="gymId" class="q-pa-sm">至少兩個時段各累積三堂，才會比較離峰時段。</p>
    <q-list separator>
      <q-item v-for="period in traffic" :key="period.hour">
        <q-item-section>{{ hours(period.hour) }}</q-item-section>
        <q-item-section side>{{ period.visits }} 堂中有 {{ period.busy }} 堂回報</q-item-section>
      </q-item>
    </q-list>
  </q-expansion-item>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Workout } from '@/types/workout';
import { gymTraffic } from '@/utils/gymTraffic';
import { hasTrainingPlateau, trainingTrend } from '@/utils/trainingInsights';
const props = defineProps<{
  /** 已完成的本機訓練。 */
  workouts: readonly Workout[];
}>();
/** 使用者改選的動作與廠區；沒改過時用最近一次的。 */
const pickedExercise = ref<string | null>(null);
const pickedGym = ref<string | null>(null);
const exerciseOptions = computed(() =>
  Array.from(
    new Map(
      props.workouts.flatMap((workout) =>
        workout.exercises
          .filter((row) => row.targetUnit === 'reps')
          .map((row) => [row.exerciseId, row.name] as const),
      ),
    ),
    ([value, label]) => ({ label, value }),
  ),
);
const gymOptions = computed(() =>
  Array.from(
    new Map(
      props.workouts.flatMap((workout) =>
        workout.gymId && workout.gymName && workout.busyReports !== undefined
          ? [[workout.gymId, workout.gymName] as const]
          : [],
      ),
    ),
    ([value, label]) => ({ label, value }),
  ),
);
/** 選項由最近的訓練往前排，預設看最近有負重紀錄的動作，打開就有內容。 */
const exerciseId = computed({
  get: () =>
    pickedExercise.value ??
    exerciseOptions.value.find((item) => trainingTrend(props.workouts, item.value).length)?.value ??
    null,
  set: (value) => (pickedExercise.value = value),
});
const gymId = computed({
  get: () => pickedGym.value ?? gymOptions.value[0]?.value ?? null,
  set: (value) => (pickedGym.value = value),
});
const points = computed(() =>
  exerciseId.value ? trainingTrend(props.workouts, exerciseId.value) : [],
);
const trend = computed(() => points.value.slice(0, 20));
const plateau = computed(() => hasTrainingPlateau(points.value));
const maxEstimate = computed(() => Math.max(1, ...trend.value.map((point) => point.estimate ?? 0)));
const traffic = computed(() => (gymId.value ? gymTraffic(props.workouts, gymId.value) : []));
const quieter = computed(() => {
  const sampled = traffic.value
    .filter((period) => period.visits >= 3)
    .sort((a, b) => a.busy / a.visits - b.busy / b.visits);
  const [first, second] = sampled;
  return first && second && first.busy / first.visits < second.busy / second.visits
    ? first
    : undefined;
});
function hours(hour: number) {
  return `${String(hour).padStart(2, '0')}:00–${String(hour + 2).padStart(2, '0')}:00`;
}
</script>

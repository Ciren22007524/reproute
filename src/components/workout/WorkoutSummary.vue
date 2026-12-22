<!-- 唯讀的訓練時間與完成組數摘要，計時動作不計入公斤次數總量；結束後顯示熱量粗估。 -->
<template>
  <q-card flat bordered class="q-mb-md">
    <q-card-section>
      <div class="text-h6">{{ workout.planName }}／{{ workout.dayName }}</div>
      <div>{{ new Date(workout.startedAt).toLocaleString('zh-TW') }}</div>
      <div>{{ workout.gymName || '未指定廠區' }}</div>
      <div>已完成 {{ summary.completed }}／{{ summary.total }} 組</div>
      <div v-if="workout.endedAt">
        訓練時間 {{ Math.max(0, Math.round((workout.endedAt - workout.startedAt) / 60000)) }} 分鐘
      </div>
      <div>
        重量總量 {{ summary.volumeKg.toLocaleString('zh-TW') }} kg・次（僅計已完成的次數動作）
      </div>
      <template v-if="workout.endedAt && showCalories">
        <div v-if="calories !== null && calories !== undefined" class="row items-center">
          估計消耗約 {{ calories.toLocaleString('zh-TW') }} kcal（體重
          {{ bodyWeight }} kg，僅供參考）
          <q-btn
            flat
            dense
            color="primary"
            label="改體重"
            class="tap-target"
            @click="emit('editBodyWeight')"
          />
        </div>
        <q-btn
          v-else
          flat
          dense
          color="primary"
          icon="local_fire_department"
          label="輸入體重，估算熱量"
          class="tap-target"
          @click="emit('editBodyWeight')"
        />
      </template>
    </q-card-section>
  </q-card>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import type { Workout } from '@/types/workout';
import { workoutSummary } from '@/utils/workouts';
const props = defineProps<{
  /** 本次訓練快照。 */
  workout: Workout;
  /** 是否顯示熱量粗估（訓練中不顯示）。 */
  showCalories?: boolean;
  /** 估算的熱量；沒有體重時為 null。 */
  calories?: number | null;
  /** 目前設定的體重。 */
  bodyWeight?: number | null;
}>();
const emit = defineEmits<{
  /** 要求輸入或修改體重。 */
  editBodyWeight: [];
}>();
const summary = computed(() => workoutSummary(props.workout));
</script>

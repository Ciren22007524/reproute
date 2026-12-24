<!-- 讓使用者選廠區、天數和目標，再產生可編輯課表。 -->
<template>
  <q-dialog v-model="open" :persistent="busy">
    <q-card style="width: 360px">
      <q-card-section class="text-h6">依廠區產生課表</q-card-section>
      <q-card-section class="q-gutter-md">
        <q-select
          v-model="gymId"
          outlined
          label="廠區"
          emit-value
          map-options
          :options="gyms.map((gym) => ({ label: gym.name, value: gym.id }))"
        />
        <q-select v-model="days" outlined label="每週訓練天數" :options="[1, 2, 3, 4, 5]" />
        <q-select
          v-model="goal"
          outlined
          label="訓練目標"
          emit-value
          map-options
          :options="goals"
        />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat v-close-popup label="取消" class="tap-target" :disable="busy" />
        <q-btn
          color="primary"
          label="產生並編輯"
          class="tap-target"
          :loading="busy"
          :disable="!gymId"
          @click="gymId && emit('generate', gymId, days, goal)"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import type { Gym } from '@/types/domain';
import type { PlanGoal } from '@/utils/autoPlan';
const open = defineModel<boolean>({ required: true });
/** 選取的廠區，開啟前由呼叫端預選。 */
const gymId = defineModel<string | null>('gymId', { required: true });
defineProps<{
  /** 可用廠區。 */
  gyms: readonly Gym[];
  /** 正在產生及儲存課表。 */
  busy: boolean;
}>();
const emit = defineEmits<{
  /** 依選擇生成課表。 */
  generate: [gymId: string, days: number, goal: PlanGoal];
}>();
const days = ref(3);
const goal = ref<PlanGoal>('general');
const goals = [
  { label: '一般體能', value: 'general' },
  { label: '增肌', value: 'muscle' },
  { label: '肌力', value: 'strength' },
];
</script>

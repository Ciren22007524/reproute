<!-- 已完成訓練的詳情，可修正打錯的數值；不以目前課表覆蓋歷史。 -->
<template>
  <q-page padding>
    <q-banner v-if="error" role="alert"
      >{{ error
      }}<template #action><q-btn flat label="重試" class="tap-target" @click="reload" /></template
    ></q-banner>
    <q-spinner v-if="loading" aria-label="載入紀錄中" />
    <template v-else-if="workout"
      ><WorkoutSummary
        :workout="workout"
        show-calories
        :calories="calories"
        :body-weight="bodyWeight"
        @edit-body-weight="editBodyWeight"
      />
      <WorkoutRecords v-if="records.length" :records="records" :gym-name="workout.gymName" />
      <q-banner v-else-if="recordsFailed" class="q-mb-sm"
        >無法比較個人紀錄，請重新載入後重試。</q-banner
      >
      <div class="text-caption q-mb-sm">打錯的重量或次數可以直接改，會自動儲存。</div>
      <WorkoutExercises
        :exercises="workout.exercises"
        :busy="false"
        :readonly="true"
        editable
        :track-effort="trackEffort"
        @edit="edit"
      />
      <q-btn
        v-if="workout.quick"
        label="存成單堂課表"
        color="primary"
        class="tap-target"
        :loading="savingPlan"
        @click="savePlan"
      />
    </template>
    <EmptyState
      v-else-if="!error"
      icon="search_off"
      title="找不到已完成的紀錄"
      description="這次訓練可能尚未結束或已刪除。"
    />
  </q-page>
</template>
<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue';
import WorkoutRecords from '@/components/workout/WorkoutRecords.vue';
import WorkoutSummary from '@/components/workout/WorkoutSummary.vue';
import WorkoutExercises from '@/components/workout/WorkoutExercises.vue';
import { useBodyWeight } from '@/composables/useBodyWeight';
import { useWorkoutDetail } from '@/composables/useWorkoutDetail';
const props = defineProps<{
  /** 訓練 id。 */
  id: string;
}>();
const {
  workout,
  records,
  recordsFailed,
  trackEffort,
  edit,
  loading,
  error,
  reload,
  savingPlan,
  savePlan,
} = useWorkoutDetail(() => props.id);
const { bodyWeight, calories, editBodyWeight } = useBodyWeight(workout);
</script>

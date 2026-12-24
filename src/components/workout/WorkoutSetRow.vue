<!-- 一組實際重量、次數／秒數與主觀強度，完成時由父層儲存。 -->
<template>
  <q-card flat bordered class="q-mb-sm">
    <q-card-section>
      <div class="row items-center justify-between q-mb-sm">
        <span class="text-subtitle2"
          >第 {{ index + 1 }} 組{{ set.completed ? '・已完成' : '' }}</span
        >
        <q-btn
          v-if="!readonly && canRemove"
          flat
          round
          icon="remove_circle_outline"
          class="tap-target"
          :aria-label="`移除第 ${index + 1} 組`"
          :disable="busy"
          @click="emit('remove')"
        />
      </div>
      <div class="row q-col-gutter-sm">
        <q-input
          class="col-6"
          outlined
          type="number"
          min="0"
          step="any"
          label="重量（kg）"
          :hint="weightHint"
          :model-value="set.weightKg"
          :disable="busy || (readonly && !editable)"
          @update:model-value="emit('edit', 'weightKg', $event)"
        />
        <q-input
          class="col-6"
          outlined
          type="number"
          min="1"
          step="1"
          :label="unit === 'reps' ? '實際次數' : '實際秒數'"
          :model-value="set.actual"
          :disable="busy || (readonly && !editable)"
          @update:model-value="emit('edit', 'actual', $event)"
        />
        <q-select
          v-if="showEffort"
          class="col-6 q-mt-sm"
          outlined
          label="強度方式"
          emit-value
          map-options
          :model-value="set.effortKind"
          :options="efforts"
          :disable="busy || (readonly && !editable)"
          @update:model-value="emit('edit', 'effortKind', $event)"
        />
        <q-input
          v-if="showEffort"
          class="col-6 q-mt-sm"
          outlined
          type="number"
          :min="set.effortKind === 'rir' ? 0 : 1"
          max="10"
          :step="set.effortKind === 'rir' ? 1 : 0.5"
          :label="`${set.effortKind.toUpperCase()}（可留白）`"
          :model-value="set.effort"
          :disable="busy || (readonly && !editable)"
          @update:model-value="emit('edit', 'effort', $event)"
        />
      </div>
      <q-btn
        v-if="!readonly && canRepeat"
        flat
        color="primary"
        label="沿用上一組"
        class="tap-target q-mt-sm"
        :disable="busy"
        @click="emit('repeat')"
      />
      <q-btn
        v-if="!readonly"
        no-caps
        :label="set.completed ? '取消本組完成' : completeLabel"
        :color="set.completed ? 'positive' : 'primary'"
        class="full-width tap-target q-mt-sm"
        :disable="busy"
        @click="emit('toggle')"
      />
    </q-card-section>
  </q-card>
</template>
<script setup lang="ts">
import type { WorkoutSet } from '@/types/workout';
defineProps<{
  /** 該組紀錄。 */
  set: WorkoutSet;
  /** 組的順序。 */
  index: number;
  /** 次數或秒數。 */
  unit: 'reps' | 'seconds';
  /** 寫入時鎖定輸入。 */
  busy: boolean;
  /** 歷史模式：沒有完成、移除等訓練中的操作。 */
  readonly: boolean;
  /** 歷史模式中可以修正這組的數值。 */
  editable?: boolean;
  /** 同動作有可帶入的已完成組。 */
  canRepeat?: boolean;
  /** 此組仍空白且移除後至少有一組。 */
  canRemove?: boolean;
  /** 顯示 RIR／RPE 欄位。 */
  showEffort: boolean;
  /** 完成按鈕的文字，包含會記錄的數值。 */
  completeLabel: string;
  /** 重量下方的提示，例如每邊槓片；undefined 時不預留提示的空間。 */
  weightHint?: string | undefined;
}>();
const emit = defineEmits<{
  /** 修改一個欄位。 */
  edit: [field: 'weightKg' | 'actual' | 'effort' | 'effortKind', value: string | number | null];
  /** 切換完成並保存。 */
  toggle: [];
  /** 帶入前一個已完成組的數值。 */
  repeat: [];
  /** 移除此空白組。 */
  remove: [];
}>();
const efforts = [
  { label: 'RIR', value: 'rir' },
  { label: 'RPE', value: 'rpe' },
];
</script>

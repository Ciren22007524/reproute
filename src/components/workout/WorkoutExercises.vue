<!-- 顯示訓練快照的動作與各組，歷史模式不提供編輯；訓練中可一鍵回報器材被占用。 -->
<template>
  <q-expansion-item
    v-for="(exercise, index) in exercises"
    :key="exercise.id"
    :label="`${index + 1}. ${exercise.name}`"
    :caption="caption(exercise)"
    default-opened
    class="q-mb-md"
  >
    <q-btn
      v-if="!readonly && reportable.includes(exercise.id)"
      outline
      color="orange-10"
      icon="block"
      label="器材被占用"
      class="tap-target q-mb-sm"
      :disable="busy"
      @click="emit('occupied', exercise.id)"
    />
    <q-item-label v-if="suggestions?.[exercise.id]" caption class="q-mb-sm">
      {{ suggestions[exercise.id] }}
    </q-item-label>
    <q-item-label v-if="warmups?.[exercise.id]" caption class="q-mb-sm">
      {{ warmups[exercise.id] }}
    </q-item-label>
    <WorkoutSetRow
      v-for="(set, setIndex) in exercise.sets"
      :key="set.id"
      :set="set"
      :index="setIndex"
      :unit="exercise.targetUnit"
      :busy="busy"
      :readonly="readonly"
      :complete-label="completionLabel(exercise, set)"
      :can-remove="canRemoveWorkoutSet(exercise, set)"
      :weight-hint="plateRowIds?.has(exercise.id) ? plateHint(set.weightKg) : undefined"
      @remove="emit('remove-set', exercise.id, set.id)"
      :can-repeat="reusableSetIds?.has(set.id) ?? false"
      @repeat="emit('repeat', set.id)"
      @edit="(field, value) => emit('edit', set.id, field, value)"
      @toggle="emit('toggle', set.id)"
    />
    <q-btn
      v-if="!readonly"
      outline
      icon="add"
      color="primary"
      label="新增一組"
      :aria-label="`${exercise.name}新增一組`"
      class="tap-target q-mb-sm"
      :disable="busy || !canAddSet"
      @click="emit('add-set', exercise.id)"
    />
    <div v-if="!readonly && !canAddSet" class="text-caption">已達本堂組數上限</div>
  </q-expansion-item>
</template>
<script setup lang="ts">
import { canRemoveWorkoutSet, completionLabel } from '@/utils/workouts';
import { plateHint } from '@/utils/plates';
import type { WorkoutExercise } from '@/types/workout';
import WorkoutSetRow from './WorkoutSetRow.vue';
const { reportable = [] } = defineProps<{
  /** 訓練動作快照。 */
  exercises: WorkoutExercise[];
  /** 儲存時暫停。 */
  busy: boolean;
  /** 歷史唯讀。 */
  readonly: boolean;
  /** 可以回報器材被占用的動作列 id。 */
  reportable?: string[];
  /** 每個動作列的重量建議。 */
  suggestions?: Record<string, string>;
  /** 可以沿用前一組的組別 id。 */
  reusableSetIds?: ReadonlySet<string>;
  /** 本堂未達組數上限。 */
  canAddSet?: boolean;
  /** 用槓鈴加槓片、要顯示每邊槓片的動作列 id。 */
  plateRowIds?: ReadonlySet<string>;
  /** 每個動作列的熱身建議，空字串或沒有時不顯示。 */
  warmups?: Record<string, string>;
}>();
const emit = defineEmits<{
  /** 修改指定組。 */
  edit: [
    setId: string,
    field: 'weightKg' | 'actual' | 'effort' | 'effortKind',
    value: string | number | null,
  ];
  /** 完成或取消指定組。 */
  toggle: [setId: string];
  /** 帶入前一個完成組的數值。 */
  repeat: [setId: string];
  /** 新增空白組。 */
  'add-set': [rowId: string];
  /** 刪除空白組。 */
  'remove-set': [rowId: string, setId: string];
  /** 回報指定動作列的器材被占用。 */
  occupied: [rowId: string];
}>();

/** 目標與替代來源；歷史中也看得出原本課表的動作。 */
function caption(exercise: WorkoutExercise) {
  const target = `每組目標 ${exercise.target} ${exercise.targetUnit === 'reps' ? '次' : '秒'}`;
  return exercise.replacedFrom ? `${target}・原本：${exercise.replacedFrom.name}` : target;
}
</script>

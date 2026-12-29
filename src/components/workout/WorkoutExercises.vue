<!-- 顯示訓練快照的動作與各組，歷史模式不提供編輯；訓練中可一鍵回報器材被占用。 -->
<template>
  <q-expansion-item
    v-for="(exercise, index) in exercises"
    :key="exercise.id"
    :label="`${index + 1}. ${exercise.name}`"
    :caption="caption(exercise)"
    :model-value="isOpen(exercise)"
    @update:model-value="(open) => setOpen(exercise, open)"
    @after-hide="afterHide"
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
    <q-item-label v-if="cues?.[exercise.id]" caption class="q-mb-sm">
      {{ cues[exercise.id] }}
    </q-item-label>
    <q-item-label v-if="suggestions?.[exercise.id]" caption class="q-mb-sm">
      {{ suggestions[exercise.id] }}
    </q-item-label>
    <q-item-label v-if="warmups?.[exercise.id]" caption class="q-mb-sm">
      {{ warmups[exercise.id] }}
    </q-item-label>
    <WorkoutSetRow
      v-for="(set, setIndex) in exercise.sets"
      :id="setElementId(set.id)"
      :key="set.id"
      :set="set"
      :index="setIndex"
      :unit="exercise.targetUnit"
      :busy="busy"
      :readonly="readonly"
      :show-effort="effortShown || (readonly && set.effort !== null)"
      :editable="editable && set.completed"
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
    <q-btn
      v-if="!readonly && !effortShown"
      flat
      color="primary"
      label="記錄 RIR／RPE"
      class="tap-target q-mb-sm q-ml-sm"
      :disable="busy"
      @click="effortOpened = true"
    />
    <div v-if="!readonly && !canAddSet" class="text-caption">已達本堂組數上限</div>
  </q-expansion-item>
</template>
<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { canRemoveWorkoutSet, completionLabel, type SetField } from '@/utils/workouts';
import { plateHint } from '@/utils/plates';
import type { WorkoutExercise } from '@/types/workout';
import WorkoutSetRow from './WorkoutSetRow.vue';
const {
  exercises,
  reportable = [],
  readonly,
  trackEffort,
  nextSetId,
} = defineProps<{
  /** 訓練動作快照。 */
  exercises: WorkoutExercise[];
  /** 儲存時暫停。 */
  busy: boolean;
  /** 歷史模式：全部展開，沒有訓練中的操作。 */
  readonly: boolean;
  /** 歷史模式中可以修正已完成組的數值。 */
  editable?: boolean;
  /** 最近有在記 RIR／RPE，直接顯示欄位。 */
  trackEffort?: boolean;
  /** 接下來要做的一組；改變時自動捲到那一組。 */
  nextSetId?: string | undefined;
  /** 可以回報器材被占用的動作列 id。 */
  reportable?: string[];
  /** 每個動作列的姿勢與節奏要點，空字串或沒有時不顯示。 */
  cues?: Record<string, string>;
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
  edit: [setId: string, field: SetField, value: string | number | null];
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

/** 本堂按過「記錄 RIR／RPE」；記過一次後，之後的訓練會自動顯示。 */
const effortOpened = ref(false);
const effortShown = computed(() => trackEffort || effortOpened.value);

/** 使用者手動展開或收合的動作列；做完或取消完成後清掉，回到自動。 */
const manual = shallowRef(new Map<string, boolean>());

function isDone(exercise: WorkoutExercise) {
  return exercise.sets.every((set) => set.completed);
}
/** 訓練中做完的動作自動收合，歷史一律展開。 */
function isOpen(exercise: WorkoutExercise) {
  return manual.value.get(exercise.id) ?? (readonly || !isDone(exercise));
}
function setOpen(exercise: WorkoutExercise, open: boolean) {
  manual.value = new Map(manual.value).set(exercise.id, open);
}
watch(
  () => exercises.filter(isDone).map((row) => row.id),
  (done, before) => {
    const changed = new Set(
      [...done, ...before].filter((id) => done.includes(id) !== before.includes(id)),
    );
    if (changed.size) manual.value = new Map([...manual.value].filter(([id]) => !changed.has(id)));
  },
);

function setElementId(setId: string) {
  return `set-${setId}`;
}
/** 下一組改變後還沒捲過去；使用者自己收合動作時不捲動。 */
let scrollPending = false;
function scrollToNext() {
  if (!scrollPending || !nextSetId) return;
  scrollPending = false;
  document
    .getElementById(setElementId(nextSetId))
    ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
/** 事件發出時收合的內容還沒從版面移除，等下一個畫面再算位置。 */
function afterHide() {
  setTimeout(scrollToNext, 50);
}
watch(
  () => nextSetId,
  (_, previous) => {
    if (!previous) return;
    scrollPending = true;
    // 剛做完的動作要等收合動畫結束（after-hide）位置才正確
    const collapsing = exercises.some(
      (row) => isDone(row) && row.sets.some((set) => set.id === previous),
    );
    if (!collapsing) scrollToNext();
  },
  { flush: 'post' },
);

/** 進度、目標與替代來源；歷史中也看得出原本課表的動作。 */
function caption(exercise: WorkoutExercise) {
  const done = exercise.sets.filter((set) => set.completed).length;
  const target = `${done}／${exercise.sets.length} 組・每組目標 ${exercise.target} ${exercise.targetUnit === 'reps' ? '次' : '秒'}`;
  return exercise.replacedFrom ? `${target}・原本：${exercise.replacedFrom.name}` : target;
}
</script>

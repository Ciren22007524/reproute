<!-- 輸入自訂動作、肌群及任一組可用器材。 -->
<template>
  <q-dialog v-model="open" :persistent="busy">
    <q-card style="width: 440px">
      <q-card-section class="text-h6">{{
        exercise ? '編輯自訂動作' : '新增自訂動作'
      }}</q-card-section>
      <q-card-section>
        <q-form class="q-gutter-md" @submit="submit">
          <q-banner v-if="error" role="alert" class="bg-red-1 text-negative">{{ error }}</q-banner>
          <q-input v-model="name" outlined label="動作名稱" maxlength="80" :disable="busy" />
          <q-input
            v-model="nameEn"
            outlined
            label="英文名稱（選填）"
            maxlength="80"
            :disable="busy"
          />
          <q-select
            v-model="pattern"
            outlined
            label="動作模式"
            :options="exercisePatterns"
            :disable="busy"
          />
          <q-select
            v-model="primaryMuscles"
            outlined
            multiple
            use-chips
            label="主要肌群"
            :options="muscleOptions"
            :disable="busy"
          />
          <q-select
            v-model="secondaryMuscles"
            outlined
            multiple
            use-chips
            label="次要肌群（選填）"
            :options="muscleOptions"
            :disable="busy"
          />
          <q-toggle v-model="bodyweight" label="可徒手完成" :disable="busy" />
          <div v-for="(group, index) in groups" :key="index">
            <q-select
              :model-value="group"
              outlined
              multiple
              use-chips
              emit-value
              map-options
              :label="`第 ${index + 1} 組器材`"
              :options="equipmentOptions"
              :disable="busy"
              @update:model-value="(value: string[]) => setGroup(index, value)"
            />
            <q-btn
              v-if="groups.length > 1"
              flat
              label="移除這組器材"
              class="tap-target"
              :disable="busy"
              @click="groups = groups.filter((_, position) => position !== index)"
            />
          </div>
          <q-btn
            flat
            label="新增另一組可用器材"
            class="tap-target"
            :disable="busy || groups.length >= (bodyweight ? 9 : 10)"
            @click="groups = [...groups, []]"
          />
          <div class="row justify-end q-gutter-sm">
            <q-btn flat v-close-popup label="取消" class="tap-target" :disable="busy" />
            <q-btn
              type="submit"
              color="primary"
              label="儲存動作"
              class="tap-target"
              :loading="busy"
              :disable="!valid"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { equipment } from '@/data/catalog';
import { exercises } from '@/data/exercises';
import type { Exercise } from '@/types/exercise';
import { exercisePatterns, type CustomExerciseDraft } from '@/utils/customExercises';
const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  /** 儲存進行中。 */
  busy: boolean;
  /** 儲存失敗訊息。 */
  error: string;
  /** 編輯時載入既有資料。 */
  exercise: Exercise | null;
}>();
const emit = defineEmits<{
  /** 儲存使用者輸入的動作。 */
  save: [draft: CustomExerciseDraft];
}>();
const muscleOptions = [
  ...new Set(exercises.flatMap((item) => [...item.primaryMuscles, ...item.secondaryMuscles])),
];
const equipmentOptions = equipment.map((item) => ({ label: item.name, value: item.id }));
const name = ref('');
const nameEn = ref('');
const pattern = ref<string | null>(null);
const primaryMuscles = ref<string[]>([]);
const secondaryMuscles = ref<string[]>([]);
const groups = ref<string[][]>([[]]);
const bodyweight = ref(false);
const valid = computed(
  () =>
    !!name.value.trim() &&
    !!pattern.value &&
    primaryMuscles.value.length > 0 &&
    groups.value.filter((group) => group.length).length + Number(bodyweight.value) <= 10 &&
    (groups.value.every((group) => group.length > 0 && group.length <= 20) ||
      (bodyweight.value && groups.value.length === 1 && groups.value[0]?.length === 0)),
);
watch(open, (value) => {
  if (!value) return;
  const current = props.exercise;
  name.value = current?.name ?? '';
  nameEn.value = current?.nameEn ?? '';
  pattern.value = current?.pattern ?? null;
  primaryMuscles.value = [...(current?.primaryMuscles ?? [])];
  secondaryMuscles.value = [...(current?.secondaryMuscles ?? [])];
  const equipment = current?.equipment.filter((group) => group.length > 0) ?? [];
  groups.value = equipment.length ? equipment.map((group) => [...group]) : [[]];
  bodyweight.value = current?.equipment.some((group) => !group.length) ?? false;
});
function setGroup(index: number, value: string[]) {
  groups.value = groups.value.map((group, position) => (position === index ? value : group));
}
function submit() {
  if (!valid.value || !pattern.value) return;
  emit('save', {
    name: name.value,
    nameEn: nameEn.value,
    pattern: pattern.value,
    primaryMuscles: primaryMuscles.value,
    secondaryMuscles: secondaryMuscles.value,
    equipment: [...(bodyweight.value ? [[]] : []), ...groups.value.filter((group) => group.length)],
  });
}
</script>

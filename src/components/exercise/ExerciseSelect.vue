<!-- 搜尋並選一個動作，選了就直接執行，不用再按一次按鈕。 -->
<template>
  <q-select
    :model-value="null"
    outlined
    use-input
    emit-value
    map-options
    input-debounce="0"
    :label="label"
    :options="options"
    :disable="busy"
    @filter="filter"
    @update:model-value="(id: string | null) => id && emit('select', id)"
  >
    <template #option="{ itemProps, opt }">
      <q-item v-bind="itemProps">
        <q-item-section>
          <q-item-label>{{ opt.label }}</q-item-label>
          <q-item-label caption>{{ opt.muscles }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item><q-item-section>找不到符合的動作</q-item-section></q-item>
    </template>
  </q-select>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { GymInventory } from '@/types/domain';
import type { Exercise } from '@/types/exercise';
import { filterExercises } from '@/utils/exercises';
const { catalog, inventory } = defineProps<{
  /** 可選的內建與自訂動作；封存的不列出。 */
  catalog: readonly Exercise[];
  /** 欄位說明，寫出選了會發生什麼事。 */
  label: string;
  /** 儲存或重新載入時暫停選擇。 */
  busy: boolean;
  /** 只列出這些器材做得到的動作；沒給時不限制。 */
  inventory?: GymInventory | undefined;
}>();
const emit = defineEmits<{
  /** 選了一個動作。 */
  select: [id: string];
}>();
const query = ref('');
const options = computed(() =>
  filterExercises(
    catalog.filter((item) => !item.archived),
    query.value,
    null,
    inventory,
  ).map((item) => ({
    label: item.name,
    value: item.id,
    muscles: item.primaryMuscles.join('、'),
  })),
);
function filter(input: string, update: (callback: () => void) => void) {
  update(() => {
    query.value = input;
  });
}
</script>

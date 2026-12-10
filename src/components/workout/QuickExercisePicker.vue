<!-- 臨時開練及訓練中新增動作共用的搜尋選擇器。 -->
<template>
  <q-form class="q-mb-md" @submit="submit">
    <q-select
      v-model="selected"
      outlined
      use-input
      emit-value
      map-options
      label="選擇動作（可搜尋）"
      :options="options"
      :disable="busy"
      @filter="filter"
    />
    <q-btn
      type="submit"
      :label="action"
      color="primary"
      class="tap-target q-mt-sm"
      :disable="busy || !selected"
    />
  </q-form>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Exercise } from '@/types/exercise';
const props = defineProps<{
  /** 可選的內建與自訂動作。 */
  catalog: readonly Exercise[];
  /** 開始或追加動作的按鈕文字。 */
  action: string;
  /** 儲存或重新載入時暫停選擇。 */
  busy: boolean;
}>();
const emit = defineEmits<{
  /** 確認選取的動作。 */
  select: [id: string];
}>();
const selected = ref<string | null>(null);
const query = ref('');
const options = computed(() =>
  props.catalog
    .filter(
      (item) => !item.archived && `${item.name} ${item.nameEn}`.toLowerCase().includes(query.value),
    )
    .map((item) => ({ label: item.name, value: item.id })),
);
function filter(input: string, update: (callback: () => void) => void) {
  update(() => {
    query.value = input.trim().toLowerCase();
  });
}
function submit() {
  if (!selected.value || props.busy) return;
  emit('select', selected.value);
  selected.value = null;
}
</script>

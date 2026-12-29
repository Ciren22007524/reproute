<!-- 組間休息倒數，固定在標題列下方，捲動時也看得到；同時提示下一組。 -->
<template>
  <q-page-sticky position="top" expand class="rest-bar">
    <q-banner inline-actions class="full-width bg-blue-1 text-dark shadow-2">
      <div class="text-subtitle1">休息 {{ formatRest(seconds) }}</div>
      <div v-if="next" class="text-caption">下一組：{{ next }}</div>
      <div v-if="note" class="text-caption text-weight-medium">{{ note }}</div>
      <template #action>
        <q-btn flat color="primary" class="tap-target" label="結束休息" @click="emit('stop')" />
      </template>
    </q-banner>
  </q-page-sticky>
</template>
<script setup lang="ts">
import { formatRest } from '@/utils/restTime';
defineProps<{
  /** 剩餘秒數。 */
  seconds: number;
  /** 下一組的說明；全部做完時為空字串。 */
  next: string;
  /** 給下一組的提醒，例如上一組太輕；沒有時不顯示。 */
  note?: string | undefined;
}>();
const emit = defineEmits<{
  /** 提前結束休息。 */
  stop: [];
}>();
</script>
<style scoped>
/* 蓋在訓練內容上，但低於標題列與通知 */
.rest-bar {
  z-index: 1;
}
</style>

<!-- 顯示本堂刷新且有基準可比較的個人紀錄。 -->
<template>
  <section class="q-mb-md" aria-label="本堂個人紀錄">
    <div class="text-subtitle1">本堂新紀錄</div>
    <div class="text-caption q-mb-sm">
      {{ gymName ? `與「${gymName}」先前紀錄比較` : '與先前未選廠區的紀錄比較' }}
    </div>
    <q-list bordered separator class="rounded-borders">
      <q-item v-for="record in records" :key="`${record.exerciseId}-${record.kind}`">
        <q-item-section>
          <q-item-label>{{ record.name }}</q-item-label>
          <q-item-label caption>{{ description(record) }}</q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
  </section>
</template>
<script setup lang="ts">
import type { PersonalRecord } from '@/utils/personalRecords';
defineProps<{
  /** 本堂刷新紀錄。 */
  records: readonly PersonalRecord[];
  /** 訓練時的廠區名稱。 */
  gymName: string | null;
}>();
function description(record: PersonalRecord): string {
  if (record.kind === 'reps')
    return `${record.weightKg} kg 的最多次數從 ${record.previous} 次增至 ${record.current} 次`;
  const label = record.kind === 'estimate' ? '估算 1RM' : '最重一組';
  return `${label}從 ${record.previous} kg 增至 ${record.current} kg`;
}
</script>

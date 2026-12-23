<!-- 紀錄頁上方的本週摘要：堂數、組數、訓練量與連續訓練週數。 -->
<template>
  <q-card flat bordered class="q-mb-md">
    <q-card-section class="row q-col-gutter-sm text-center">
      <div class="col-4">
        <div class="text-h6">{{ stats.sessions }}</div>
        <div class="text-caption text-grey-7">本週堂數</div>
      </div>
      <div class="col-4">
        <div class="text-h6">{{ stats.sets }}</div>
        <div class="text-caption text-grey-7">完成組數</div>
      </div>
      <div class="col-4">
        <div class="text-h6">{{ stats.volumeKg.toLocaleString('zh-TW') }}</div>
        <div class="text-caption text-grey-7">訓練量（kg）</div>
      </div>
    </q-card-section>
    <q-card-section v-if="stats.streakWeeks > 1" class="q-pt-none text-center text-positive">
      已連續 {{ stats.streakWeeks }} 週有訓練
    </q-card-section>
  </q-card>
</template>
<script setup lang="ts">
import type { WeeklyStats } from '@/utils/weeklyStats';
defineProps<{
  /** 本週摘要。 */
  stats: WeeklyStats;
}>();
</script>

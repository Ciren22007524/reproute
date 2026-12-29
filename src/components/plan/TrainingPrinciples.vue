<!-- 課表頁的重訓入門原則與自我檢核。 -->
<template>
  <q-expansion-item
    label="重訓入門原則"
    icon="menu_book"
    header-class="tap-target"
    class="rounded-borders q-mb-md"
  >
    <div class="q-px-md q-pb-md">
      <section v-for="principle in principles" :key="principle.title" class="q-mb-md">
        <h2 class="text-subtitle1 text-weight-medium q-my-none">{{ principle.title }}</h2>
        <p class="q-mb-none">{{ principle.description }}</p>
      </section>
      <h2 class="text-subtitle1 text-weight-medium q-my-none">訓練後自我檢核</h2>
      <p class="q-mb-none">
        今天記下重量和次數了嗎？動作是否穩定、回放是否受控？每組大約還能做幾次？下次練同一肌群前有足夠時間恢復嗎？
      </p>
    </div>
  </q-expansion-item>
</template>

<script setup lang="ts">
const principles = [
  {
    title: '循序增加挑戰',
    description:
      '記下重量、次數和組數。當目前重量能穩定達到目標時，可以先加一點次數，或試著增加最小可用重量。疲勞較高時，維持或減量也是合理的安排。',
  },
  {
    title: '控制回放，用合適的動作範圍',
    description:
      '在你能穩定控制且沒有疼痛的範圍內完成動作。回放重量時保持控制，避免靠甩動或反彈完成下一次。節奏可依動作與當天狀況調整。',
  },
  {
    title: '在動作品質下降前停下',
    description:
      'RIR 是一組結束時，你估計還能用穩定動作完成的次數。想練增肌時，保留約 1–3 次可作為參考。剛學動作時可以多留幾次，先熟悉動作與用力感。',
  },
  {
    title: '先站穩，再發力',
    description:
      '依動作調好站姿、握距或座椅，讓身體有穩定支撐。保持自然呼吸，可在用力時吐氣。遇到尖銳疼痛、頭暈或失去控制時，先停止該組。',
  },
  {
    title: '把恢復排進課表',
    description:
      '把同一肌群的訓練分散到幾天，依疲勞和表現安排休息。規律睡眠、吃得夠，並從日常飲食攝取足量蛋白質，有助於訓練後恢復。',
  },
];
</script>

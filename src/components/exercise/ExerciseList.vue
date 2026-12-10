<!-- 顯示動作的肌群、器材選項及相同模式替代動作，不處理資料庫。 -->
<template>
  <q-list bordered class="rounded-borders">
    <q-expansion-item
      v-for="item in items"
      :key="item.id"
      :label="item.name"
      :caption="item.archived ? `${item.pattern}・已封存` : item.pattern"
    >
      <q-card>
        <q-card-section>
          <div v-if="isCustomExercise(item.id)" class="q-mb-sm q-gutter-xs">
            <q-btn
              flat
              label="編輯"
              :aria-label="`編輯${item.name}`"
              class="tap-target"
              :disable="busy"
              @click="emit('edit', item)"
            />
            <q-btn
              flat
              :label="item.archived ? '恢復' : '封存'"
              class="tap-target"
              :aria-label="`${item.archived ? '恢復' : '封存'}${item.name}`"
              :disable="busy"
              @click="emit('archive', item)"
            />
          </div>
          <div class="text-caption q-mb-sm">{{ item.nameEn }}</div>
          <div>主要肌群：{{ item.primaryMuscles.join('、') }}</div>
          <div>次要肌群：{{ item.secondaryMuscles.join('、') || '無' }}</div>
          <div class="q-mt-sm">器材（以下任一組齊全即可）：</div>
          <div v-for="(group, index) in item.equipment" :key="index">
            {{ equipmentNames(group) }}
          </div>
          <div class="q-mt-sm">同模式替代動作{{ inventory ? '（依此廠區器材）' : '' }}：</div>
          <div>
            {{
              availableAlternatives(item, catalog, inventory)
                .map((e) => e.name)
                .join('、') || '目前無符合的替代動作'
            }}
          </div>
        </q-card-section>
      </q-card>
    </q-expansion-item>
  </q-list>
</template>

<script setup lang="ts">
import { equipmentById } from '@/data/catalog';
import type { GymInventory } from '@/types/domain';
import type { Exercise } from '@/types/exercise';
import { isCustomExercise } from '@/utils/customExercises';
import { availableAlternatives } from '@/utils/exercises';

defineProps<{
  /** 已套用搜尋條件的動作。 */
  items: Exercise[];
  /** 可用於匹配替代動作的完整清單。 */
  catalog: Exercise[];
  /** 選定廠區的清點結果；未選廠區時顯示所有替代動作。 */
  inventory: GymInventory | undefined;
  /** 等待資料寫入。 */
  busy: boolean;
}>();
const emit = defineEmits<{
  /** 開啟動作編輯。 */
  edit: [item: Exercise];
  /** 切換封存狀態。 */
  archive: [item: Exercise];
}>();
function equipmentNames(group: string[]): string {
  return group.map((id) => equipmentById.get(id)?.name ?? id).join(' ＋ ') || '徒手，不需器材';
}
</script>

<!-- 今日訓練：從單堂或多日課表選一天開始，免登入保存到本機。 -->
<template>
  <q-page padding>
    <q-banner v-if="error" role="alert" class="q-mb-md bg-red-1 text-negative">
      {{ error
      }}<template #action
        ><q-btn flat label="重新載入" class="tap-target" :disable="busy" @click="reload"
      /></template>
    </q-banner>
    <q-spinner v-if="loading" aria-label="載入訓練中" />
    <template v-else-if="workout">
      <WorkoutSummary :workout="workout" />
      <div class="q-mb-sm">{{ dirty ? '尚未儲存' : '已自動儲存，可稍後接續' }}</div>
      <RestBar
        v-if="restSeconds > 0 && !error"
        :seconds="restSeconds"
        :next="nextSetText(nextSet)"
        :note="nextSet && lightHints[nextSet.row.id]"
        @stop="stopRest"
      />
      <WorkoutExercises
        :track-effort="trackEffort"
        :next-set-id="nextSet?.set.id"
        :suggestions="suggestions"
        :plate-row-ids="plateRowIds"
        :cues="cues"
        :warmups="warmups"
        :exercises="workout.exercises"
        :busy="busy || conflict"
        :readonly="false"
        :reportable="reportable"
        :reusable-set-ids="reusableSetIds"
        @repeat="repeatSet"
        :can-add-set="canAddSet"
        @add-set="addSet"
        @remove-set="removeSet"
        @edit="edit"
        @toggle="toggle"
        @occupied="report"
      />
      <ExerciseSelect
        v-if="workout.quick"
        class="q-mb-md"
        :catalog="catalog"
        :inventory="inventory"
        label="加入動作（可搜尋名稱或肌群）"
        :busy="busy || conflict"
        @select="addQuickExercise"
      />
      <div class="q-gutter-sm q-mb-lg">
        <q-btn
          v-if="error && !conflict"
          label="重試儲存"
          color="primary"
          class="tap-target"
          :loading="busy"
          @click="persist(false)"
        />
        <q-btn
          label="結束訓練"
          color="positive"
          class="tap-target"
          :disable="busy || conflict"
          @click="finish"
        />
        <q-btn
          label="放棄訓練"
          flat
          color="negative"
          class="tap-target"
          :disable="busy || conflict"
          @click="discard"
        />
      </div>
    </template>
    <template v-else>
      <q-select
        v-model="gymId"
        outlined
        clearable
        emit-value
        map-options
        label="廠區（可不選）"
        :options="gymOptions"
        :disable="busy"
        class="q-mb-md"
      />
      <q-btn
        v-if="!planOptions.length && !error"
        label="開始練 A／B／C 全身課表"
        icon="play_arrow"
        color="primary"
        class="full-width tap-target q-mb-md"
        :loading="busy"
        @click="startStarter"
      />
      <q-expansion-item
        v-if="catalog.length"
        label="臨時開練"
        icon="bolt"
        class="q-mb-md"
        :default-opened="!planOptions.length"
      >
        <ExerciseSelect
          class="q-mb-md"
          :catalog="catalog"
          :inventory="selectedInventory"
          label="選第一個動作就開始（可搜尋名稱或肌群）"
          :busy="busy"
          @select="startQuick"
        />
      </q-expansion-item>
      <template v-if="planOptions.length">
        <q-select
          v-model="planId"
          outlined
          emit-value
          map-options
          label="選擇課表"
          :options="planOptions"
          :disable="busy"
          class="q-mb-md"
        />
        <q-select
          v-model="dayId"
          outlined
          emit-value
          map-options
          label="選擇訓練日"
          :options="dayOptions"
          :hint="rotationHint"
          :disable="busy || !planId"
          class="q-mb-md"
        />
        <q-card v-if="adjustments.length" flat bordered class="q-mb-md">
          <q-card-section class="q-pb-none">
            <div class="text-subtitle1">廠區器材預覽</div>
            <div class="text-caption">替換只套用到本堂訓練。</div>
          </q-card-section>
          <q-list>
            <q-item v-for="item in adjustments" :key="item.rowId">
              <q-item-section>
                <q-item-label>{{ item.name }}</q-item-label>
                <q-item-label v-if="item.replacement" caption
                  >改做 {{ item.replacement.name }}</q-item-label
                >
                <q-item-label v-else caption class="text-orange-10"
                  >器材不足，無替代，保留原動作</q-item-label
                >
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>
        <q-btn
          :label="startLabel"
          color="primary"
          class="full-width tap-target"
          :loading="busy"
          :disable="!planId || !dayId"
          @click="start"
        />
      </template>
      <q-btn
        v-else-if="!error"
        to="/plans"
        label="自己排課表"
        flat
        color="primary"
        class="tap-target"
      />
    </template>
  </q-page>
</template>
<script setup lang="ts">
import RestBar from '@/components/workout/RestBar.vue';
import ExerciseSelect from '@/components/exercise/ExerciseSelect.vue';
import WorkoutSummary from '@/components/workout/WorkoutSummary.vue';
import WorkoutExercises from '@/components/workout/WorkoutExercises.vue';
import { useEquipmentBusy } from '@/composables/useEquipmentBusy';
import { useWorkout } from '@/composables/useWorkout';
import { nextSetText } from '@/utils/restTime';
const {
  planId,
  dayId,
  gymId,
  planOptions,
  dayOptions,
  rotationHint,
  gymOptions,
  adjustments,
  startLabel,
  workout,
  loading,
  busy,
  error,
  conflict,
  dirty,
  start,
  startStarter,
  startQuick,
  addQuickExercise,
  edit,
  trackEffort,
  reusableSetIds,
  repeatSet,
  canAddSet,
  addSet,
  removeSet,
  toggle,
  persist,
  finish,
  discard,
  reload,
  inventory,
  selectedInventory,
  catalog,
  catalogById,
  suggestions,
  plateRowIds,
  cues,
  warmups,
  lightHints,
  restSeconds,
  nextSet,
  stopRest,
  apply,
} = useWorkout();
const { reportable, report } = useEquipmentBusy(workout, inventory, apply, catalog, catalogById);
</script>

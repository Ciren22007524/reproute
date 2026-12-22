<!-- 完整本機備份頁，檔案可透過作業系統保存到 iCloud Drive 等位置。 -->
<template>
  <q-page padding>
    <q-banner v-if="error" role="alert" class="q-mb-md bg-red-1 text-negative">{{
      error
    }}</q-banner>
    <div class="text-h6 q-mb-sm">完整資料備份</div>
    <div class="q-mb-md">
      包含廠區、自訂動作、課表、已完成與已儲存的進行中訓練，不含登入或雲端憑證。先儲存編輯中的資料，再下載備份。
    </div>
    <q-btn
      label="下載完整備份"
      icon="download"
      color="primary"
      class="tap-target q-mb-lg"
      :loading="busy"
      @click="download"
    />
    <q-expansion-item label="Google Drive 備份" icon="cloud_upload" class="q-mb-md">
      <div v-if="driveStatus" class="q-py-sm">{{ driveStatus }}</div>
      <div v-else class="row q-gutter-sm q-py-sm">
        <q-btn
          outline
          label="備份至 Drive"
          class="tap-target"
          :disable="busy || !driveClientId"
          @click="drive('upload')"
        />
        <q-btn
          outline
          label="預覽 Drive 最新備份"
          class="tap-target"
          :disable="busy || !driveClientId"
          @click="drive('restore')"
        />
      </div>
    </q-expansion-item>
    <q-expansion-item v-if="cloudAvailable" label="自家雲端備份" icon="cloud_sync" class="q-mb-md">
      <div class="q-py-sm">
        {{
          cloudUser
            ? `以 ${cloudUser.email || '目前帳號'} 保存一份，再次備份會取代上一份。`
            : '按下按鈕會先登入自家雲端，回來後再按一次。每個帳號保存一份，再次備份會取代上一份。'
        }}
      </div>
      <div class="row q-gutter-sm q-pb-sm">
        <q-btn
          outline
          label="備份至自家雲端"
          class="tap-target"
          :disable="busy"
          @click="cloud('upload')"
        />
        <q-btn
          outline
          label="預覽雲端備份"
          class="tap-target"
          :disable="busy"
          @click="cloud('restore')"
        />
      </div>
    </q-expansion-item>
    <div class="text-h6 q-mb-sm">還原完整備份</div>
    <div class="q-mb-md">
      還原會新增副本，不覆蓋或清除原有資料。檔案最多 10
      MB；含進行中訓練時，本機必須先結束或放棄目前訓練。
    </div>
    <q-file
      :model-value="file"
      outlined
      clearable
      label="選擇完整備份 JSON"
      accept=".json,application/json"
      :disable="busy"
      @update:model-value="selectFile"
    />
    <q-card v-if="preview" flat bordered class="q-my-md">
      <q-card-section>
        <div>備份時間：{{ new Date(preview.exportedAt).toLocaleString('zh-TW') }}</div>
        <div>
          {{ preview.gyms.length }} 個廠區、{{
            preview.customExercises?.length ?? 0
          }}
          個自訂動作、{{ preview.plans.length }} 份課表、{{ preview.workouts.length }}
          次訓練
        </div>
        <div v-if="preview.workouts.some((item) => item.status === 'active')" class="q-mt-sm">
          包含 1 堂進行中訓練，還原後可在今日訓練接續。
        </div>
        <q-btn
          label="確認新增副本並還原"
          color="primary"
          class="tap-target q-mt-md"
          :loading="busy"
          @click="restore"
        />
      </q-card-section>
    </q-card>
    <div class="q-mt-lg">
      可將檔案存到系統提供的 iCloud Drive
      或其他位置，再從那裡選檔還原。這是手動備份，不是背景同步；沒有使用 Apple 登入或取得 iCloud API
      權限。
    </div>
  </q-page>
</template>
<script setup lang="ts">
import { useBackup } from '@/composables/useBackup';
const {
  file,
  preview,
  busy,
  error,
  download,
  selectFile,
  restore,
  driveClientId,
  driveStatus,
  drive,
  cloudAvailable,
  cloudUser,
  cloud,
} = useBackup();
</script>

<!-- auth-service 登入回呼：驗證並交換授權碼後回到原本的頁面，失敗時說明可以重試。 -->
<template>
  <q-page padding>
    <q-spinner v-if="!failed" aria-label="登入中" />
    <template v-else>
      <EmptyState
        icon="error_outline"
        title="登入沒有完成"
        description="可能是登入逾時或在其他分頁重新登入。本機資料不受影響，可以回到首頁再試一次。"
      />
      <q-btn to="/" label="回到首頁" color="primary" class="tap-target" />
    </template>
  </q-page>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import EmptyState from '@/components/common/EmptyState.vue';
import { useLogin } from '@/composables/useLogin';

const router = useRouter();
const { completeLogin } = useLogin();
const failed = ref(false);

onMounted(async () => {
  try {
    const returnTo = await completeLogin(new URL(window.location.href));
    // replace：不把帶授權碼的網址留在瀏覽紀錄
    await router.replace(returnTo);
  } catch (error) {
    console.warn('Login callback failed:', error instanceof Error ? error.message : 'unknown');
    failed.value = true;
    await router.replace({ path: '/auth/callback', query: {} });
  }
});
</script>

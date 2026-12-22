<!-- 本機使用狀態、備份入口與選用的自家雲端登入；不在啟動時要求登入或導向外部驗證。 -->
<template>
  <q-btn
    flat
    round
    :icon="user ? 'account_circle' : 'devices'"
    :aria-label="user ? '帳號與本機狀態' : '本機使用狀態'"
    class="tap-target"
  >
    <q-menu v-model="menuOpen">
      <q-list style="min-width: 240px">
        <q-item>
          <q-item-section>
            <q-item-label>{{
              user ? user.email || '已登入自家雲端' : '本機模式・不需登入'
            }}</q-item-label>
            <q-item-label caption>資料保存在這台裝置，雲端服務需另行連接。</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-close-popup clickable to="/backup" class="tap-target">
          <q-item-section avatar><q-icon name="backup" /></q-item-section>
          <q-item-section>備份與還原</q-item-section>
        </q-item>
        <q-item v-if="user" clickable class="tap-target" @click="signOut">
          <q-item-section avatar><q-icon name="logout" /></q-item-section>
          <q-item-section>登出自家雲端</q-item-section>
        </q-item>
        <q-item
          v-else-if="available"
          v-close-popup
          clickable
          class="tap-target"
          @click="startLogin"
        >
          <q-item-section avatar><q-icon name="login" /></q-item-section>
          <q-item-section>
            <q-item-label>登入自家雲端</q-item-label>
            <q-item-label caption>之後的雲端同步會用到，本機功能不需要</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import { useQuasar } from 'quasar';
import { useRoute } from 'vue-router';
import { useLogin } from '@/composables/useLogin';

const $q = useQuasar();
const route = useRoute();
const { available, user, login, logout } = useLogin();
const menuOpen = ref(false);

// 先關選單再登出：登出會用 v-if 換掉這個項目，v-close-popup 來不及作用，選單會一直開著
function signOut() {
  menuOpen.value = false;
  logout();
  $q.notify({ message: '已登出自家雲端，本機資料不受影響' });
}

async function startLogin() {
  try {
    await login(route.fullPath);
  } catch {
    $q.notify({ type: 'negative', message: '無法連到登入服務，請確認網路後再試' });
  }
}
</script>

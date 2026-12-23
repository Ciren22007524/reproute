import { defineRouter } from '#q-app';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';

import routes from './routes';
import { isChunkLoadError, shouldReload, type ReloadMark } from '@/utils/chunkReload';

const RELOAD_KEY = 'reproute.chunkReload';

function readMark(): ReloadMark | null {
  try {
    return JSON.parse(sessionStorage.getItem(RELOAD_KEY) ?? 'null') as ReloadMark | null;
  } catch {
    return null;
  }
}

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter((/* { store, ssrContext } */) => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  });

  // 新版部署後舊分頁檔已被清掉：整頁載入目標網址，就會拿到新版
  Router.onError((error, to) => {
    if (!isChunkLoadError(error)) return;
    const now = Date.now();
    if (!shouldReload(to.fullPath, readMark(), now)) return;
    try {
      sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ path: to.fullPath, at: now }));
    } catch {
      // 無法記錄時仍重新載入一次；重整後若再失敗，瀏覽器會停在錯誤而不是無限重整
    }
    window.location.assign(to.fullPath);
  });

  return Router;
});

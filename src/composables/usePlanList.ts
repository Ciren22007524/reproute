/** 課表清單、模式選擇、刪除與復原；頁面不直接存取資料庫。 */
import { onMounted, ref, shallowRef } from 'vue';
import { useQuasar } from 'quasar';
import { useRouter } from 'vue-router';
import { useDeleteNotice } from '@/composables/useDeleteNotice';
import { listExercises } from '@/db/exercises';
import { listGyms } from '@/db/gyms';
import type { Gym } from '@/types/domain';
import { buildAutoPlan, type PlanGoal } from '@/utils/autoPlan';
import { deletePlan, listPlans, PlanConflictError, restorePlan, savePlan } from '@/db/plans';
import { listWorkouts } from '@/db/workouts';
import { defaultGym } from '@/utils/defaultGym';
import { buildStarterPlan } from '@/utils/starterPlan';
import type { PlanMode, TrainingPlan } from '@/types/plan';

/** 載入與管理本機課表。 */
export function usePlanList() {
  const $q = useQuasar();
  const { notifyDeleted } = useDeleteNotice();
  const router = useRouter();
  const plans = shallowRef<TrainingPlan[]>([]);
  const loading = ref(true);
  const error = ref('');
  const creating = ref(false);
  const deleting = ref(false);
  const autoOpen = ref(false);
  const generating = ref(false);
  const gyms = shallowRef<Gym[]>([]);
  /** 產生課表時預選的廠區，規則同今日訓練；都沒清點過時用第一間。 */
  const autoGymId = ref<string | null>(null);

  async function openAuto() {
    error.value = '';
    try {
      const [items, history] = await Promise.all([listGyms(), listWorkouts().catch(() => [])]);
      gyms.value = items;
      autoGymId.value = (defaultGym(items, history) ?? items[0])?.id ?? null;
      if (gyms.value.length) autoOpen.value = true;
      else error.value = '請先新增廠區。';
    } catch {
      error.value = '無法載入廠區，請稍後重試。';
    }
  }

  async function generate(gymId: string, days: number, goal: PlanGoal) {
    const gym = gyms.value.find((item) => item.id === gymId);
    if (!gym || generating.value) return;
    generating.value = true;
    error.value = '';
    try {
      const plan = buildAutoPlan(gym, days, goal, await listExercises());
      if (!plan) throw new Error('Invalid plan inputs');
      const saved = await savePlan(plan, null);
      autoOpen.value = false;
      await router.push(`/plans/${saved.id}`);
    } catch {
      error.value = '無法產生課表，請確認器材清單與儲存空間後重試。';
      autoOpen.value = false;
    } finally {
      generating.value = false;
    }
  }

  /** 一鍵加入內建課表，直接帶到今日訓練並選好。 */
  async function addStarter() {
    if (generating.value) return;
    generating.value = true;
    error.value = '';
    try {
      const saved = await savePlan(buildStarterPlan(), null);
      $q.notify({ type: 'positive', message: `已加入「${saved.name}」` });
      await router.push({ path: '/', query: { plan: saved.id } });
    } catch {
      error.value = '無法加入課表，請確認儲存空間後重試。';
    } finally {
      generating.value = false;
    }
  }

  async function reload() {
    loading.value = true;
    error.value = '';
    try {
      plans.value = await listPlans();
    } catch {
      error.value = '無法讀取課表，請確認瀏覽器可儲存資料後重試。';
    } finally {
      loading.value = false;
    }
  }
  onMounted(reload);

  /** 模式只影響課表結構，不自動建立訓練紀錄。 */
  async function create(mode: PlanMode) {
    creating.value = false;
    await router.push({ path: '/plans/new', query: { mode } });
  }

  /** 直接軟刪除並提供復原，失敗時保持清單並提供重試。 */
  async function remove(plan: TrainingPlan) {
    if (deleting.value) return;
    deleting.value = true;
    try {
      const deleted = await deletePlan(plan);
      notifyDeleted(plan.name, async () => {
        await restorePlan(deleted);
        await reload();
      });
      await reload();
    } catch (cause) {
      error.value =
        cause instanceof PlanConflictError
          ? '課表已在其他分頁修改，請重新載入後再操作。'
          : '刪除失敗，請稍後重試。';
    } finally {
      deleting.value = false;
    }
  }
  return {
    plans,
    loading,
    error,
    creating,
    deleting,
    reload,
    create,
    remove,
    autoOpen,
    gyms,
    autoGymId,
    generating,
    openAuto,
    generate,
    addStarter,
  };
}

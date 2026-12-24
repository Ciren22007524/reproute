/** 動作資料庫頁的查詢與廠區狀態，頁面不直接讀寫 IndexedDB。 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import {
  ExerciseConflictError,
  listExercises,
  saveCustomExercise,
  setCustomExerciseArchived,
} from '@/db/exercises';
import type { Exercise } from '@/types/exercise';
import { exercisePatterns, type CustomExerciseDraft } from '@/utils/customExercises';
import { listGyms } from '@/db/gyms';
import { exercises } from '@/data/exercises';
import type { Gym } from '@/types/domain';
import { filterExercises } from '@/utils/exercises';
import { knownInventory } from '@/utils/inventory';
import { useDeleteNotice } from './useDeleteNotice';

/** 提供搜尋、動作模式與廠區器材篩選。 */
export function useExerciseCatalog() {
  const { notifyUndoable } = useDeleteNotice();
  const keyword = ref<string | null>('');
  const pattern = ref<string | null>(null);
  const gymId = ref<string | null>(null);
  const gyms = shallowRef<Gym[]>([]);
  const loading = ref(true);
  const error = ref('');
  const selectedGym = computed(() => gyms.value.find((gym) => gym.id === gymId.value));
  const inventory = computed(() => knownInventory(selectedGym.value?.inventory));
  /** 選了還沒清點的廠區：列出所有動作，並說明原因。 */
  const uncounted = computed(() => !!selectedGym.value && !inventory.value);
  const catalog = shallowRef(exercises);
  const patterns = exercisePatterns;
  const creating = ref(false);
  const editing = shallowRef<Exercise | null>(null);
  const showArchived = ref(false);
  const saving = ref(false);
  const saveError = ref('');
  function openCreate(item: Exercise | null = null) {
    if (saving.value) return;
    saveError.value = '';
    editing.value = item;
    creating.value = true;
  }
  async function save(draft: CustomExerciseDraft) {
    if (saving.value) return;
    saving.value = true;
    saveError.value = '';
    try {
      await saveCustomExercise(draft, editing.value ?? undefined);
    } catch (cause) {
      if (cause instanceof ExerciseConflictError) {
        await reload();
        saveError.value = '這個動作已在其他分頁更新，請關閉後重新開啟編輯。';
      } else saveError.value = '無法儲存動作，請確認輸入和本機儲存空間後重試。';
      return;
    } finally {
      saving.value = false;
    }
    creating.value = false;
    keyword.value = draft.name.trim();
    pattern.value = null;
    gymId.value = null;
    await reload();
  }
  async function toggleArchived(item: Exercise) {
    if (saving.value) return;
    saving.value = true;
    try {
      const updated = await setCustomExerciseArchived(item, !item.archived);
      notifyUndoable(`已${updated.archived ? '封存' : '恢復'}「${item.name}」`, async () => {
        await setCustomExerciseArchived(updated, !updated.archived);
        await reload();
      });
      await reload();
    } catch (cause) {
      if (cause instanceof ExerciseConflictError) {
        await reload();
        error.value = '這個動作已在其他分頁更新，已重新載入。';
      } else error.value = '無法更新封存狀態，請稍後重試。';
    } finally {
      saving.value = false;
    }
  }
  const gymOptions = computed(() => gyms.value.map((gym) => ({ label: gym.name, value: gym.id })));
  const results = computed(() =>
    filterExercises(
      catalog.value.filter((item) => showArchived.value || !item.archived),
      keyword.value ?? '',
      pattern.value,
      inventory.value,
    ),
  );

  /** 失敗時可重試；不把載入失敗誤認為沒有廠區。 */
  async function reload() {
    loading.value = true;
    error.value = '';
    try {
      const [allGyms, items] = await Promise.all([listGyms(), listExercises()]);
      gyms.value = allGyms;
      catalog.value = items;
    } catch {
      error.value = '無法讀取本機動作或廠區，請確認瀏覽器可儲存資料後重試。';
    } finally {
      loading.value = false;
    }
  }
  onMounted(reload);
  return {
    catalog,
    creating,
    editing,
    showArchived,
    toggleArchived,
    saving,
    saveError,
    openCreate,
    save,
    keyword,
    pattern,
    gymId,
    gyms,
    patterns,
    gymOptions,
    results,
    inventory,
    uncounted,
    loading,
    error,
    reload,
  };
}

/** 免登入訓練流程：選課表、保存每組、接續、結束與離開保護。 */
import { applyRotations, planRotations, ROTATION_SESSIONS } from '@/utils/variationRotation';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { listPlans } from '@/db/plans';
import { listGyms } from '@/db/gyms';
import {
  ActiveWorkoutError,
  deleteWorkout,
  reopenWorkout,
  restoreDiscardedWorkout,
  getActiveWorkout,
  listWorkouts,
  saveWorkout,
  startWorkout,
  startQuickWorkout,
  WorkoutConflictError,
  WorkoutPreviewConflictError,
} from '@/db/workouts';
import type { Gym } from '@/types/domain';
import type { TrainingPlan } from '@/types/plan';
import type { Workout, WorkoutSet } from '@/types/workout';
import { listExercises } from '@/db/exercises';
import type { Exercise } from '@/types/exercise';
import { appendQuickExercise } from '@/utils/quickWorkouts';
import { defaultPlan, nextPlanDay } from '@/utils/planRotation';
import { defaultGym } from '@/utils/defaultGym';
import { gymAdjustments } from '@/utils/gymAdjustments';
import { usesBarbellPlates } from '@/utils/plates';
import { warmupHint } from '@/utils/warmup';
import { prefillWeights, weightSuggestion } from '@/utils/trainingInsights';
import { useBackupReminder } from './useBackupReminder';
import { useScreenWakeLock } from './useScreenWakeLock';
import { createAutosave } from '@/utils/autosave';
import { allSetsDone, findNextSet, restSeconds } from '@/utils/restTime';
import { useDeleteNotice } from './useDeleteNotice';
import { useRestTimer } from './useRestTimer';
import {
  MAX_WORKOUT_SETS,
  addWorkoutSet,
  completionValues,
  removeWorkoutSet,
  reusableSetValues,
  tracksEffort,
  updateSetWeight,
  updateWorkoutSet,
  workoutError,
  workoutSummary,
} from '@/utils/workouts';

/** 復原結束或放棄的次數；離開後又回到今日訓練才按復原時，讓目前的頁面重新載入。 */
const restoredCount = ref(0);
/** 最近完成一組的動作列，用來找休息後的下一組；放在模組層，切換分頁回來仍從同一個動作接著做。 */
const lastRowId = ref<string | null>(null);

/** 提供今日訓練頁所需狀態；只有資料存取層會碰 IndexedDB。 */
export function useWorkout() {
  const $q = useQuasar();
  const router = useRouter();
  const route = useRoute();
  const plans = shallowRef<TrainingPlan[]>([]);
  const gyms = shallowRef<Gym[]>([]);
  const planId = ref<string | null>(null);
  const dayId = ref<string | null>(null);
  const gymId = ref<string | null>(null);
  let gymPreselected = false;
  const workout = shallowRef<Workout | null>(null);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref('');
  const conflict = ref(false);
  const snapshot = ref('');
  const history = shallowRef<Workout[]>([]);
  const catalog = shallowRef<Exercise[]>([]);
  const catalogById = computed(() => new Map(catalog.value.map((item) => [item.id, item])));
  const rest = useRestTimer();
  const nextSet = computed(() =>
    workout.value ? findNextSet(workout.value, lastRowId.value) : undefined,
  );
  const { notifyUndoable, UNDO_FAILED } = useDeleteNotice();
  const { remindAfterFinish } = useBackupReminder();
  useScreenWakeLock(computed(() => workout.value?.status === 'active'));
  /** 用槓鈴加槓片的動作列，顯示每邊槓片。 */
  const plateRowIds = computed(
    () =>
      new Set(
        (workout.value?.exercises ?? [])
          .filter((row) => usesBarbellPlates(catalogById.value.get(row.exerciseId)))
          .map((row) => row.id),
      ),
  );
  /** 槓鈴動作還沒開始做時，依第一組重量建議熱身。 */
  const warmups = computed(() =>
    Object.fromEntries(
      (workout.value?.exercises ?? [])
        .filter((row) => plateRowIds.value.has(row.id) && !row.sets.some((set) => set.completed))
        .map((row) => [row.id, warmupHint(row.sets[0]?.weightKg ?? null)]),
    ),
  );
  const suggestions = computed(() =>
    Object.fromEntries(
      (workout.value?.exercises ?? []).map((row) => {
        const exercise = catalogById.value.get(row.exerciseId);
        const loaded = exercise?.equipment.some((group) => group.length > 0);
        return [
          row.id,
          loaded
            ? weightSuggestion(row, history.value, workout.value?.gymId ?? null) ||
              (row.targetUnit === 'reps' && !row.sets[0]?.completed ? '可先用輕重量試做一組' : '')
            : '',
        ];
      }),
    ),
  );
  watch(
    () => workout.value?.id,
    (id) => rest.keepFor(id),
  );
  const dirty = computed(() => !!workout.value && JSON.stringify(workout.value) !== snapshot.value);
  const planOptions = computed(() =>
    plans.value.map((item) => ({
      label: `${item.name}（${item.mode === 'single' ? '單堂' : '多日'}）`,
      value: item.id,
    })),
  );
  const selectedPlan = computed(() => plans.value.find((item) => item.id === planId.value));
  const selectedDay = computed(() =>
    selectedPlan.value?.days.find((item) => item.id === dayId.value),
  );
  const selectedGym = computed(() => gyms.value.find((item) => item.id === gymId.value));
  const dayOptions = computed(
    () => selectedPlan.value?.days.map((day) => ({ label: day.name, value: day.id })) ?? [],
  );
  const adjustments = computed(() =>
    selectedDay.value && selectedGym.value
      ? gymAdjustments(selectedDay.value, catalogById.value, selectedGym.value.inventory)
      : [],
  );
  const startLabel = computed(() =>
    adjustments.value.some((item) => item.replacement)
      ? '套用替換並開始'
      : adjustments.value.length
        ? '保留原動作並開始'
        : '開始訓練',
  );
  const rotation = computed(() =>
    selectedPlan.value ? nextPlanDay(selectedPlan.value, history.value) : undefined,
  );
  const rotationHint = computed(() => {
    const suggested = rotation.value?.day;
    const previous = rotation.value?.previous;
    return suggested && previous
      ? `上次完成「${previous.name}」，下一堂建議「${suggested.name}」`
      : '';
  });
  const gymOptions = computed(() => gyms.value.map((gym) => ({ label: gym.name, value: gym.id })));
  const summary = computed(() => (workout.value ? workoutSummary(workout.value) : null));
  /** 開始時選的廠區器材；沒選或廠區已刪除時為 undefined。 */
  const inventory = computed(
    () => gyms.value.find((gym) => gym.id === workout.value?.gymId)?.inventory,
  );
  watch(planId, () => {
    dayId.value = rotation.value?.day?.id ?? null;
  });

  /** 輸入有誤或還不能操作時的提示；用通知顯示，捲到頁面下方也看得到。 */
  function warn(message: string) {
    $q.notify({ type: 'negative', message });
  }
  // 儲存失敗等訊息留在頁面最上方供重新載入；訓練中多半捲在下面，另外跳通知
  watch(error, (message) => {
    if (message && workout.value) warn(message);
  });

  function accept(value: Workout | null) {
    workout.value = value;
    snapshot.value = value ? JSON.stringify(value) : '';
    conflict.value = false;
  }
  async function load() {
    loading.value = true;
    error.value = '';
    try {
      const [active, allPlans, allGyms, completed, items] = await Promise.all([
        getActiveWorkout(),
        listPlans(),
        listGyms(),
        listWorkouts().catch(() => []),
        listExercises(),
      ]);
      history.value = completed;
      catalog.value = items;
      plans.value = allPlans;
      gyms.value = allGyms;
      // 已選好的課表不更動；第一次載入才自動選，訓練日由 planId 的 watch 帶出
      planId.value ??= defaultPlan(allPlans, completed, route.query.plan)?.id ?? null;
      // 只在第一次載入預選廠區；之後使用者清空就維持不選
      if (!gymPreselected) gymId.value = defaultGym(allGyms, completed)?.id ?? null;
      gymPreselected = true;
      accept(active ?? null);
      // 訓練可能已在其他分頁結束，此時 id 沒有變化，watch 不會觸發
      rest.keepFor(active?.id);
    } catch {
      error.value = '無法讀取本機資料，請確認瀏覽器可儲存資料後重試。';
    } finally {
      loading.value = false;
    }
  }
  onMounted(load);
  watch(restoredCount, load);
  async function start() {
    const plan = selectedPlan.value;
    const day = selectedDay.value;
    const gym = selectedGym.value;
    if (!plan || !day || busy.value || (gymId.value && !gym)) return;
    busy.value = true;
    error.value = '';
    let started: Workout | null = null;
    try {
      started = await startWorkout(plan.id, day.id, gym?.id ?? null, {
        planVersion: plan.updatedAt,
        gymVersion: gym?.updatedAt ?? null,
        adjustments: adjustments.value,
      });
      accept(started);
    } catch (cause) {
      if (cause instanceof ActiveWorkoutError) {
        await load();
        $q.notify({ message: '已有進行中的訓練，已為你載入', type: 'info' });
      } else if (cause instanceof WorkoutPreviewConflictError) {
        await load();
        if (!selectedPlan.value) planId.value = null;
        if (!selectedDay.value) dayId.value = rotation.value?.day?.id ?? null;
        if (!selectedGym.value) gymId.value = null;
        error.value = '課表或廠區已有更新，請重新確認器材預覽。';
      } else error.value = '無法開始訓練，請重新載入並確認課表每堂不超過 500 組。';
    } finally {
      busy.value = false;
    }
    if (started) await prepareStarted(started);
  }
  /** 開始後立刻帶入建議重量並儲存，使用者不必自己輸入。 */
  async function fillSuggestedWeights(current: Workout) {
    const filled = prefillWeights(current, history.value);
    if (filled !== current) await apply(filled);
  }

  /**
   * 開練後一次處理：長期停滯的動作換成變化式（規則見 utils/variationRotation.ts），
   * 再帶入建議重量；有輪替時用一行通知說明並提供復原，復原後仍保留帶入的重量。
   */
  async function prepareStarted(started: Workout) {
    if (workout.value !== started) return;
    const rotations = planRotations(started, history.value, catalogById.value, inventory.value);
    const plain = prefillWeights(started, history.value);
    const next = rotations.length
      ? prefillWeights(applyRotations(started, rotations), history.value)
      : plain;
    if (next !== started && !(await apply(next))) return;
    if (!rotations.length) return;
    const names = rotations.map((item) => `${item.from.name}→${item.to.name}`).join('、');
    $q.notify({
      type: 'info',
      message: `近六堂沒有進步，今天換成變化式：${names}（${ROTATION_SESSIONS} 堂後換回）`,
      timeout: 8000,
      actions: [
        {
          label: '復原',
          color: 'white',
          handler: () => {
            if (workout.value?.id !== next.id) return;
            if (JSON.stringify(workout.value.exercises) !== JSON.stringify(next.exercises)) {
              $q.notify({ message: '紀錄已經改過，無法復原', type: 'warning' });
              return;
            }
            void apply({ ...workout.value, exercises: plain.exercises }).then(
              (ok) => ok && $q.notify({ message: '已復原', type: 'info' }),
            );
          },
        },
      ],
    });
  }
  async function startQuick(exerciseId: string) {
    if (busy.value || workout.value) return;
    busy.value = true;
    error.value = '';
    let started: Workout | null = null;
    try {
      started = await startQuickWorkout(exerciseId, gymId.value);
      accept(started);
    } catch (cause) {
      if (cause instanceof ActiveWorkoutError) {
        await load();
        $q.notify({ message: '已有進行中的訓練，已為你載入', type: 'info' });
      } else if (cause instanceof WorkoutPreviewConflictError) {
        await load();
        if (!selectedGym.value) gymId.value = null;
        error.value = '廠區已有更新，請重新選取。';
      } else error.value = '無法開始臨時訓練，請稍後重試。';
    } finally {
      busy.value = false;
    }
    if (started) await fillSuggestedWeights(started);
  }

  async function addQuickExercise(exerciseId: string) {
    const current = workout.value;
    const exercise = catalogById.value.get(exerciseId);
    if (!current || !exercise || exercise.archived || busy.value || conflict.value) return;
    const next = appendQuickExercise(current, exercise, catalogById.value);
    if (!next) {
      warn('每堂最多 500 組，無法再加入動作。');
      return;
    }
    await apply(prefillWeights(next, history.value));
  }

  function edit(
    setId: string,
    field: 'weightKg' | 'actual' | 'effort' | 'effortKind',
    value: string | number | null,
  ) {
    if (!workout.value || busy.value) return;
    const number = value === null || value === '' ? null : Number(value);
    if (field === 'weightKg') workout.value = updateSetWeight(workout.value, setId, number);
    else {
      const patch: Partial<WorkoutSet> =
        field === 'effortKind'
          ? { effortKind: value === 'rpe' ? 'rpe' : 'rir', effort: null }
          : { [field]: number };
      workout.value = updateWorkoutSet(workout.value, setId, patch);
    }
    if (!conflict.value) error.value = '';
  }
  /** 本堂或最近幾堂有記 RIR／RPE。 */
  const trackEffort = computed(() =>
    tracksEffort(workout.value ? [workout.value, ...history.value] : history.value),
  );
  const reusableValues = computed(() =>
    workout.value ? reusableSetValues(workout.value) : undefined,
  );
  const reusableSetIds = computed(() => new Set(reusableValues.value?.keys()));

  function repeatSet(setId: string) {
    if (!workout.value || busy.value || conflict.value) return;
    const values = reusableValues.value?.get(setId);
    if (!values) return;
    workout.value = updateWorkoutSet(workout.value, setId, values);
    error.value = '';
  }

  function saveFailed(cause: unknown) {
    conflict.value = cause instanceof WorkoutConflictError;
    error.value = conflict.value
      ? '其他分頁已更新或結束此訓練。草稿保留，請確認需要的內容後重新載入。'
      : '儲存失敗，草稿保留，請確認儲存空間後重試。';
  }
  /** 輸入後自動儲存；不鎖定畫面，儲存期間仍可繼續輸入。 */
  const autosave = createAutosave(
    () =>
      !!workout.value &&
      dirty.value &&
      !busy.value &&
      !conflict.value &&
      !workoutError(workout.value),
    async () => {
      const draft = workout.value;
      if (!draft) return;
      try {
        const saved = await saveWorkout(draft, draft.updatedAt);
        if (workout.value?.id !== saved.id) return;
        // 儲存期間可能又改了內容，只更新版本，不蓋掉新的輸入
        workout.value = { ...workout.value, updatedAt: saved.updatedAt };
        snapshot.value = JSON.stringify(saved);
        error.value = '';
      } catch (cause) {
        saveFailed(cause);
      }
    },
  );
  watch(workout, () => {
    if (dirty.value) autosave.schedule();
  });
  /** 切到其他 App 時系統可能直接關掉頁面，先存起來。 */
  function saveWhenHidden() {
    if (document.visibilityState === 'hidden') void autosave.flush();
  }

  /** 儲存成功回傳 true；quiet 時由呼叫端自行通知。 */
  async function persist(finish = false, quiet = false): Promise<boolean> {
    if (!workout.value || busy.value || conflict.value) return false;
    const invalid = workoutError(workout.value);
    if (invalid) {
      warn(invalid);
      return false;
    }
    error.value = '';
    busy.value = true;
    try {
      await autosave.settle();
      const saved = await saveWorkout(workout.value, workout.value.updatedAt, finish);
      accept(saved);
      if (finish) {
        await router.push(`/history/${saved.id}`);
        notifyFinished(saved);
        // history 是開始前載入的已完成紀錄，加上剛完成的這一堂
        remindAfterFinish(history.value.length + 1);
      } else if (!quiet) $q.notify({ type: 'positive', message: '訓練進度已儲存' });
      return true;
    } catch (cause) {
      saveFailed(cause);
      return false;
    } finally {
      busy.value = false;
    }
  }
  /** 換上整份新的訓練內容並儲存，供器材被占用時自動重排與替換使用。 */
  async function apply(next: Workout): Promise<boolean> {
    if (!workout.value || busy.value || conflict.value) return false;
    workout.value = next;
    return persist(false, true);
  }
  const canAddSet = computed(() => (summary.value?.total ?? 0) < MAX_WORKOUT_SETS);

  async function addSet(rowId: string) {
    const current = workout.value;
    if (!current || busy.value || conflict.value) return;
    const next = addWorkoutSet(current, rowId);
    if (next !== current) await apply(next);
  }

  async function removeSet(rowId: string, setId: string) {
    const current = workout.value;
    if (!current || busy.value || conflict.value) return;
    const next = removeWorkoutSet(current, rowId, setId);
    if (next !== current) await apply(next);
  }

  /** 完成本組時保存整份有效草稿；失敗時草稿保留，可以重試。 */
  async function toggle(setId: string) {
    if (!workout.value || busy.value || conflict.value) return;
    const row = workout.value.exercises.find((item) => item.sets.some((set) => set.id === setId));
    const set = row?.sets.find((item) => item.id === setId);
    if (!row || !set) return;
    const next = updateWorkoutSet(
      workout.value,
      setId,
      set.completed ? { completed: false } : { ...completionValues(row, set), completed: true },
    );
    const invalid = workoutError(next);
    if (invalid) {
      warn(invalid);
      return;
    }
    workout.value = next;
    lastRowId.value = row.id;
    // 按鈕變色與休息倒數已能看出存好了，不再跳通知蓋住下一組的按鈕
    // 整堂最後一組做完就不用再休息
    if ((await persist(false, true)) && !set.completed && !allSetsDone(next))
      rest.start(restSeconds(row, catalogById.value.get(row.exerciseId)), next.id);
    else rest.stop();
  }
  /** 至少完成一組就直接結束並保存，不先跳確認。 */
  function finish() {
    if (!summary.value?.completed) {
      warn('至少完成一組後才能結束訓練。');
      return;
    }
    void persist(true);
  }
  /** 通知已保存；按「復原」回到今日訓練接著練。 */
  function notifyFinished(saved: Workout) {
    const { total, completed } = workoutSummary(saved);
    const left = total > completed ? `，還有 ${total - completed} 組未完成` : '';
    notifyUndoable(
      `已保存「${saved.planName}／${saved.dayName}」${left}`,
      async () => {
        await reopenWorkout(saved);
        restoredCount.value += 1;
        await router.push('/');
      },
      describeUndoError,
    );
  }
  /** 結束或放棄無法復原的原因。 */
  function describeUndoError(cause: unknown): string {
    return cause instanceof ActiveWorkoutError ? '已有另一堂進行中的訓練，無法復原' : UNDO_FAILED;
  }
  /** 直接放棄並提供復原，不先跳確認；還沒儲存的輸入會一起復原。 */
  async function discard() {
    if (!workout.value || busy.value) return;
    busy.value = true;
    try {
      await autosave.settle();
      const current = workout.value;
      const discarded = await deleteWorkout(current);
      accept(null);
      error.value = '';
      // 輸入有誤的草稿不能存成進行中訓練，退回上次儲存的內容
      const exercises = workoutError(current) ? discarded.exercises : current.exercises;
      notifyUndoable(
        `已放棄「${current.planName}／${current.dayName}」`,
        async () => {
          await restoreDiscardedWorkout(discarded, exercises);
          restoredCount.value += 1;
        },
        describeUndoError,
      );
    } catch {
      error.value = '無法放棄，訓練可能已在其他分頁修改，請重新載入後再操作。';
    } finally {
      busy.value = false;
    }
  }
  /** 離開前先存好；只有輸入有誤或存不進去時才詢問。 */
  async function confirmLeave(): Promise<boolean> {
    if (!dirty.value) return true;
    if (busy.value) return false;
    await autosave.flush();
    if (!dirty.value) return true;
    return new Promise((resolve) => {
      $q.dialog({
        title: '尚未儲存',
        message: '有數值不正確或無法儲存，要捨棄這些修改嗎？已儲存的訓練仍可接續。',
        cancel: { label: '繼續編輯' },
        ok: { label: '捨棄修改', color: 'negative' },
      })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false))
        .onDismiss(() => resolve(false));
    });
  }
  async function reload() {
    if (await confirmLeave()) await load();
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  onBeforeRouteLeave(confirmLeave);
  onMounted(() => {
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('visibilitychange', saveWhenHidden);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', beforeUnload);
    document.removeEventListener('visibilitychange', saveWhenHidden);
  });
  return {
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
    summary,
    inventory,
    catalog,
    catalogById,
    suggestions,
    plateRowIds,
    warmups,
    restSeconds: rest.seconds,
    nextSet,
    stopRest: rest.stop,
    apply,
    start,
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
  };
}

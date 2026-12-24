/** 完整備份只包含沒有刪除的資料。 */
import { beforeEach, expect, it } from 'vitest';
import { resetDb, sampleGym, samplePlan, sampleWorkout } from './test-helpers';
import { exportBackup } from './backup';
import { deleteGym } from './gyms';
import { db } from './index';
import { deletePlan } from './plans';
import { deleteWorkout } from './workouts';

beforeEach(resetDb);

it('排除已刪除的廠區、課表、紀錄與放棄的訓練', async () => {
  await db.gyms.bulkAdd([sampleGym(), sampleGym('gym-kept')]);
  await db.plans.bulkAdd([samplePlan(), samplePlan('plan-kept')]);
  await db.workouts.bulkAdd([
    sampleWorkout('completed'),
    sampleWorkout('completed', 'workout-kept'),
    sampleWorkout('active', 'discarded'),
  ]);
  await deleteGym('gym');
  await deletePlan(samplePlan());
  await deleteWorkout(sampleWorkout('completed'));
  await deleteWorkout(sampleWorkout('active', 'discarded'));

  const backup = await exportBackup();
  expect(backup.gyms.map((item) => item.id)).toEqual(['gym-kept']);
  expect(backup.plans.map((item) => item.id)).toEqual(['plan-kept']);
  expect(backup.workouts.map((item) => item.id)).toEqual(['workout-kept']);
});

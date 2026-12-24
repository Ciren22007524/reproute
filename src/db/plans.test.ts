/** 課表的軟刪除與復原。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb, samplePlan } from './test-helpers';
import { db } from './index';
import { deletePlan, getPlan, listPlans, PlanConflictError, restorePlan } from './plans';

beforeEach(async () => {
  await resetDb();
  await db.plans.add(samplePlan());
});

describe('刪除課表', () => {
  it('刪除後清單與單筆讀取都找不到', async () => {
    await deletePlan(samplePlan());
    expect(await listPlans()).toEqual([]);
    expect(await getPlan('plan')).toBeUndefined();
  });

  it('清單版本過期時拒絕，課表保留', async () => {
    const stale = { ...samplePlan(), updatedAt: 1 };
    await expect(deletePlan(stale)).rejects.toBeInstanceOf(PlanConflictError);
    expect(await getPlan('plan')).toEqual(samplePlan());
  });
});

describe('復原課表', () => {
  it('內容完整回來，刪除標記移除，版本往前', async () => {
    const deleted = await deletePlan(samplePlan());
    await restorePlan(deleted);
    const restored = await getPlan('plan');
    expect(restored).toEqual({ ...samplePlan(), updatedAt: restored?.updatedAt });
    expect(restored?.updatedAt).toBeGreaterThan(deleted.updatedAt);
  });

  it('刪除後又被改過時拒絕，資料維持不變', async () => {
    const deleted = await deletePlan(samplePlan());
    const changed = { ...deleted, name: '改過', updatedAt: deleted.updatedAt + 1 };
    await db.plans.put(changed);
    await expect(restorePlan(deleted)).rejects.toBeInstanceOf(PlanConflictError);
    expect(await db.plans.get('plan')).toEqual(changed);
  });
});

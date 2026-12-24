/** 廠區的軟刪除與復原。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb, sampleGym } from './test-helpers';
import { deleteGym, getGym, GymConflictError, listGyms, restoreGym } from './gyms';
import { db } from './index';

beforeEach(async () => {
  await resetDb();
  await db.gyms.bulkAdd([sampleGym(), sampleGym('other')]);
});

describe('刪除廠區', () => {
  it('刪除後清單與單筆讀取都找不到，其他廠區不受影響', async () => {
    await deleteGym('gym');
    expect((await listGyms()).map((gym) => gym.id)).toEqual(['other']);
    expect(await getGym('gym')).toBeUndefined();
  });

  it('重複刪除時拒絕', async () => {
    await deleteGym('gym');
    await expect(deleteGym('gym')).rejects.toBeInstanceOf(GymConflictError);
  });
});

describe('復原廠區', () => {
  it('清點結果完整回來，刪除標記移除，版本往前', async () => {
    const deleted = await deleteGym('gym');
    await restoreGym(deleted);
    const restored = await getGym('gym');
    expect(restored).toEqual({ ...sampleGym(), updatedAt: restored?.updatedAt });
    expect(restored?.updatedAt).toBeGreaterThan(deleted.updatedAt);
  });

  it('刪除後又被改過時拒絕，資料維持不變', async () => {
    const deleted = await deleteGym('gym');
    const changed = { ...deleted, name: '改過', updatedAt: deleted.updatedAt + 1 };
    await db.gyms.put(changed);
    await expect(restoreGym(deleted)).rejects.toBeInstanceOf(GymConflictError);
    expect(await db.gyms.get('gym')).toEqual(changed);
  });

  it('重複復原時拒絕', async () => {
    const deleted = await deleteGym('gym');
    await restoreGym(deleted);
    await expect(restoreGym(deleted)).rejects.toBeInstanceOf(GymConflictError);
  });
});

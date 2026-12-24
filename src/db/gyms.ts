/**
 * 廠區資料的存取（repository）。
 *
 * 所有讀寫 gyms 資料表的地方都經過這裡，頁面不直接碰 Dexie。
 * 刪除是軟刪除（標記 deletedAt），讀取時一律排除，供復原與之後的 D1 同步使用。
 */
import { db } from './index';
import type { Gym } from '@/types/domain';

/** 廠區不存在、已刪除，或復原前又被改過 */
export class GymConflictError extends Error {}

/** 所有未刪除的廠區，最近修改的排最前面 */
export function listGyms(): Promise<Gym[]> {
  return db.gyms
    .orderBy('updatedAt')
    .reverse()
    .filter((gym) => !gym.deletedAt)
    .toArray();
}

/** 用 id 取得廠區；找不到或已刪除時回傳 undefined */
export async function getGym(id: string): Promise<Gym | undefined> {
  const gym = await db.gyms.get(id);
  return gym?.deletedAt ? undefined : gym;
}

/** 建立一個空的廠區（還沒清點任何器材），回傳新廠區 */
export async function createGym(name: string): Promise<Gym> {
  const now = Date.now();
  const gym: Gym = {
    id: crypto.randomUUID(),
    name: name.trim(),
    inventory: {},
    createdAt: now,
    updatedAt: now,
  };
  await db.gyms.add(gym);
  return gym;
}

/** 備份一律以新 id 匯入，避免同 id 或同名廠區被意外覆蓋。 */
export async function importGymCopy(source: Gym): Promise<Gym> {
  const now = Date.now();
  const gym: Gym = {
    id: crypto.randomUUID(),
    name: `${source.name}（匯入）`,
    inventory: JSON.parse(JSON.stringify(source.inventory)) as Gym['inventory'],
    createdAt: now,
    updatedAt: now,
  };
  await db.gyms.add(gym);
  return gym;
}

/**
 * 儲存整個廠區（新增或覆蓋）。
 *
 * 傳進來的物件可能含有 Vue 的 reactive proxy（而且不只最外層），
 * IndexedDB 存不了 proxy；toRaw 只能解開最外層，所以改用 JSON 來回轉一次做深拷貝。
 * Gym 只含字串、數字與純物件，JSON 不會遺失資料。
 */
export async function saveGym(gym: Gym): Promise<void> {
  await db.gyms.put(JSON.parse(JSON.stringify(gym)) as Gym);
}

/** 軟刪除廠區，保留清點結果；回傳刪除後的版本，供復原比對 */
export async function deleteGym(id: string): Promise<Gym> {
  return db.transaction('rw', db.gyms, async () => {
    const current = await getGym(id);
    if (!current) throw new GymConflictError();
    const now = Math.max(Date.now(), current.updatedAt + 1);
    const deleted: Gym = { ...current, updatedAt: now, deletedAt: now };
    await db.gyms.put(deleted);
    return deleted;
  });
}

/** 復原剛刪除的廠區與清點結果；刪除後又被改過就拒絕 */
export async function restoreGym(deleted: Gym): Promise<void> {
  await db.transaction('rw', db.gyms, async () => {
    const current = await db.gyms.get(deleted.id);
    if (!current?.deletedAt || current.updatedAt !== deleted.updatedAt)
      throw new GymConflictError();
    const restored = { ...current, updatedAt: Math.max(Date.now(), current.updatedAt + 1) };
    delete restored.deletedAt;
    await db.gyms.put(restored);
  });
}

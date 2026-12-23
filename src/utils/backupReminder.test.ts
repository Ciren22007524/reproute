/** 完成訓練後提醒備份的條件。 */
import { describe, expect, it } from 'vitest';
import { shouldRemindBackup } from './backupReminder';

const DAY = 86_400_000;

describe('備份提醒', () => {
  it('完成的訓練少於三筆時不提醒', () => {
    expect(shouldRemindBackup(null, 2, 100 * DAY)).toBe(false);
  });

  it('從沒備份過、已有三筆訓練時提醒', () => {
    expect(shouldRemindBackup(null, 3, 100 * DAY)).toBe(true);
  });

  it('七天內備份過不提醒，超過七天才提醒', () => {
    expect(shouldRemindBackup(93 * DAY, 10, 100 * DAY)).toBe(false);
    expect(shouldRemindBackup(93 * DAY - 1, 10, 100 * DAY)).toBe(true);
  });
});

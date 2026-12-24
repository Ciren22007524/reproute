/** 建議重量要落在健身房拿得到的級距。 */
import { describe, expect, it } from 'vitest';
import { floorWeight, nearestWeight, nextWeight, weightStep } from './weightStep';

describe('推測級距', () => {
  it('預設 2.5 kg；20 kg 同時符合兩種，不當成 2 kg 級距的證據', () => {
    expect(weightStep(20, [20])).toBe(2.5);
    expect(weightStep(22.5, [20, 22.5])).toBe(2.5);
  });
  it('做過 22、24 這種重量時用 2 kg', () => {
    expect(weightStep(30, [20, 22, 24, 30])).toBe(2);
  });
  it('不到 10 kg 用 1 kg，但用過 7.5 就是 2.5 kg', () => {
    expect(weightStep(5, [4, 5])).toBe(1);
    expect(weightStep(8, [6, 8])).toBe(1);
    expect(weightStep(7.5, [5, 7.5])).toBe(2.5);
  });
});

describe('換成拿得到的重量', () => {
  it('加重剛好一級，不在級距上的重量進到下一級', () => {
    expect(nextWeight(60, 2.5)).toBe(62.5);
    expect(nextWeight(20.5, 2.5)).toBe(22.5);
    expect(nextWeight(22, 2)).toBe(24);
  });
  it('減量不超過指定值，估算取最接近的', () => {
    expect(floorWeight(54, 2.5)).toBe(52.5);
    expect(floorWeight(52.5, 2.5)).toBe(52.5);
    expect(nearestWeight(18.5, 2.5)).toBe(17.5);
    expect(nearestWeight(19.4, 2.5)).toBe(20);
  });
});

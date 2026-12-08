import { describe, expect, it } from 'vitest';
import { SCORE, clearBonuses, stompPoints } from '@/systems/scoring';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('scoring rulebook', () => {
  it('multiplies chained stomps', () => {
    expect(stompPoints(100, 1)).toBe(100);
    expect(stompPoints(100, 3)).toBe(300);
    expect(stompPoints(100, 0)).toBe(100);
  });

  it('awards every bonus for a fast, clean, complete run', () => {
    const bonuses = clearBonuses({ seconds: 10, hits: 0, coinsTaken: 5, coinsTotal: 5 });
    const total = bonuses.reduce((sum, b) => sum + b.points, 0);
    expect(total).toBe(
      SCORE.levelClear +
        (SCORE.timeBonusMax - 10 * SCORE.timeBonusPerSecond) +
        SCORE.noHitBonus +
        SCORE.allCoinsBonus,
    );
  });

  it('drops bonuses that were not earned and never goes negative', () => {
    const bonuses = clearBonuses({ seconds: 500, hits: 2, coinsTaken: 1, coinsTotal: 5 });
    expect(bonuses).toEqual([{ label: 'Level clear', points: SCORE.levelClear }]);
  });
});

describe('high score', () => {
  it('only stores a higher score and survives a reload', () => {
    const storage = memoryStorage();
    const save = new SaveManager(storage);
    expect(save.recordHighScore(500)).toBe(true);
    expect(save.recordHighScore(300)).toBe(false);
    expect(new SaveManager(storage).highScore).toBe(500);
  });

  it('loads old saves without a high score as 0', () => {
    const storage = memoryStorage();
    storage.setItem(
      'decodify.save.v1',
      JSON.stringify({ version: 1, unlocked: ['1-1'], best: {} }),
    );
    expect(new SaveManager(storage).highScore).toBe(0);
  });
});

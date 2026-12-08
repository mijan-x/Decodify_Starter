import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';

describe('gameState level snapshots', () => {
  beforeEach(() => {
    gameState.reset();
    gameState.startRun('1-1');
  });

  it('rolls coins and score back when the same level restarts', () => {
    gameState.addCoin();
    gameState.addCoin();
    expect(gameState.coins).toBe(2);

    gameState.loseLife();
    gameState.startLevel('1-1'); // death restart

    expect(gameState.coins).toBe(0);
    expect(gameState.score).toBe(0);
    expect(gameState.lives).toBe(2); // the lost life is not refunded
  });

  it('keeps run totals when moving on to the next level', () => {
    gameState.addCoin();
    gameState.startLevel('1-2');
    gameState.addCoin();
    gameState.startLevel('1-2'); // die in 1-2

    expect(gameState.coins).toBe(1);
    expect(gameState.score).toBe(10);
  });

  it('starts a fresh run from zero even on the same level', () => {
    gameState.addCoin();
    gameState.startRun('1-1');
    expect(gameState.coins).toBe(0);
    expect(gameState.lives).toBe(3);
  });
});

describe('Oracle hint cadence', () => {
  it('asks for a hint on every 2nd death in a level, counted across retries', () => {
    gameState.deaths = {};
    gameState.hintDue = false;
    gameState.recordDeath('1-4', 'pit');
    expect(gameState.hintDue).toBe(false);
    gameState.startRun('1-4'); // a retry keeps the death count
    gameState.recordDeath('1-4', 'enemy');
    expect(gameState.hintDue).toBe(true);
    expect(gameState.lastDeathCause).toBe('enemy');
  });
});

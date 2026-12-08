import { bus } from '@/core/EventBus';
import { SCORE } from '@/systems/scoring';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';

  /** Coins and score as they were when the current level was entered. */
  private levelStart = { coins: 0, score: 0 };

  startRun(levelId: string): void {
    this.hintDue = false;
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.currentLevelId = '';
    this.startLevel(levelId);
  }

  /**
   * Entering a new level keeps lives/score, resets per-level counters.
   * Re-entering the same level (death, R, pause restart) rolls coins and score
   * back to the level-entry snapshot, so pickups cannot be farmed by dying.
   */
  startLevel(levelId: string): void {
    if (levelId === this.currentLevelId) {
      this.coins = this.levelStart.coins;
      this.score = this.levelStart.score;
    } else {
      this.currentLevelId = levelId;
      this.levelStart = { coins: this.coins, score: this.score };
    }
    this.levelCoins = 0;
    this.levelHits = 0;
  }

  /** Lives lost per level during this run, and how the last one was lost. */
  deaths: Record<string, number> = {};
  lastDeathCause: 'pit' | 'hazard' | 'enemy' = 'hazard';
  /** Set when the Oracle should offer a hint (every 2nd death in a level). Deaths are
   * counted across retries, so a struggling player keeps getting help. */
  hintDue = false;

  recordDeath(levelId: string, cause: 'pit' | 'hazard' | 'enemy'): void {
    this.deaths[levelId] = (this.deaths[levelId] ?? 0) + 1;
    this.lastDeathCause = cause;
    if (this.deaths[levelId] % 2 === 0) this.hintDue = true;
  }

  /** Times the player lost a life in the current attempt (for the no-damage bonus). */
  levelHits = 0;

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(SCORE.coin);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.levelHits += 1;
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();

import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x10251c : 0x26141a, 0.92)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(GAME.WIDTH / 2, 118, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 172, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const pad = (label: string, value: string | number) =>
      `${label.padEnd(20, ' ')}${String(value).padStart(7, ' ')}`;
    const bonusLines = (data.bonuses ?? []).map((b) => pad(`+ ${b.label}`, `+${b.points}`));
    const lines = [
      pad('Coins collected', data.coins),
      ...bonusLines,
      pad('Total score', data.score),
      ...(complete ? [pad('Lives remaining', data.lives)] : []),
    ];

    this.add
      .text(GAME.WIDTH / 2, 204, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: '#dbe7ff',
        align: 'left',
        lineSpacing: 5,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    const bestText = complete && best ? `best here ${best.score} pts   ·   ` : '';
    this.add
      .text(GAME.WIDTH / 2, 384, `${bestText}high score ${save.highScore}`, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (data.newHighScore) {
      const badge = this.add
        .text(GAME.WIDTH / 2, 62, '★ NEW HIGH SCORE ★', {
          fontFamily: GAME.FONT,
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#ffd166',
          stroke: '#0b1220',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
      this.tweens.add({ targets: badge, scale: 1.12, duration: 420, yoyo: true, repeat: -1 });
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 428, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 482, 'Retry this level', { onClick: () => this.retry() });
    } else {
      new Button(this, GAME.WIDTH / 2, 428, complete ? 'Back to level select' : 'Try again', {
        primary: !complete,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, GAME.WIDTH / 2, 482, 'Level select', { onClick: () => this.toSelect() });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 16,
        complete && next
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}

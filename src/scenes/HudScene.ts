import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { aiConfigured, aiOnline } from '@/ai/oracle';
import { TouchControls } from '@/ui/TouchControls';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';
  private toastTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(136, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Speedrun timer under the level name (the speed bonus is based on it).
    this.timerText = this.add
      .text(GAME.WIDTH / 2, 38, '', { fontFamily: GAME.MONO, fontSize: '11px', color: '#9fb3c8' })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.livesText = this.add
      .text(GAME.WIDTH - 62, 27, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, 78, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 12, y: 6 },
        align: 'center',
        wordWrap: { width: 480 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.createPhaseChip();
    this.createDecodePanel();
    this.createAiBadge();

    this.powerText = this.add
      .text(GAME.WIDTH - 16, 64, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#7ef2d0',
        align: 'right',
        backgroundColor: '#0b1220aa',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud)
      .setVisible(false);

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
      bus.on('bits:flipped', ({ phase }) => this.setPhaseChip(phase)),
      bus.on('ai:status', ({ online }) => this.setAiBadge(online)),
      bus.on('password:changed', ({ display, decoded }) => this.setDecode(display, decoded)),
    );

    const intro = level?.rule ?? level?.hint;
    if (intro) {
      this.time.delayedCall(400, () => this.showToast(intro));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private phaseChip?: Phaser.GameObjects.Text;
  private aiBadge?: Phaser.GameObjects.Text;

  /** Bottom-left "AI" status so players (and judges) can see which mode is live. */
  private createAiBadge(): void {
    this.aiBadge = this.add
      .text(12, GAME.HEIGHT - 10, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
        backgroundColor: '#0b1220aa',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0, 1)
      .setDepth(DEPTH.hud);
    const status = aiOnline();
    if (status === null) {
      this.aiBadge.setText(
        aiConfigured() ? 'ORACLE AI  ◌ connecting…' : 'ORACLE  ○ offline: built-in lines',
      );
    } else {
      this.setAiBadge(status);
    }
  }

  private setAiBadge(online: boolean): void {
    this.aiBadge
      ?.setText(online ? 'ORACLE AI  ● online' : 'ORACLE  ○ offline: built-in lines')
      .setColor(online ? '#7ef2d0' : '#9fb4cc');
  }
  private decodeText?: Phaser.GameObjects.Text;
  private powerText!: Phaser.GameObjects.Text;

  /** Shield / 2x status, polled from the game scene every frame. */
  private timerText!: Phaser.GameObjects.Text;

  override update(): void {
    const game = this.scene.get(SCENES.GAME) as GameScene;
    if (!game?.player) return;
    if (!game.levelFinished) {
      const t = Math.max(0, game.levelSeconds);
      const label = `TIME ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
      if (this.timerText.text !== label) this.timerText.setText(label);
    }
    const parts: string[] = [];
    if (game.shielded) parts.push('◆ SHIELD');
    const cache = game.cacheSecondsLeft;
    if (cache > 0) parts.push(`2× POINTS ${cache}s`);
    const text = parts.join('\n');
    if (this.powerText.text !== text) this.powerText.setText(text).setVisible(text.length > 0);
  }

  /** "DECODE  B _ _" plus the riddle, on levels with a password. */
  private createDecodePanel(): void {
    const game = this.scene.get(SCENES.GAME) as GameScene;
    const level = getLevel(this.levelId);
    if (!game.password) return;
    this.decodeText = this.add
      .text(16, 62, '', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#7ef2d0',
        backgroundColor: '#0b1220cc',
        padding: { x: 8, y: 5 },
      })
      .setDepth(DEPTH.hud);
    if (level?.riddle) {
      this.add
        .text(16, 92, `“${level.riddle}”`, {
          fontFamily: GAME.FONT,
          fontSize: '12px',
          fontStyle: 'italic',
          color: '#c9d6e8',
          backgroundColor: '#0b1220aa',
          padding: { x: 8, y: 4 },
          wordWrap: { width: 176 },
        })
        .setDepth(DEPTH.hud);
    }
    this.setDecode(game.password.display, game.password.decoded);
  }

  private setDecode(display: string, decoded: boolean): void {
    if (!this.decodeText) return;
    this.decodeText
      .setText(decoded ? `DECODED ✓ ${display.replace(/ /g, '')}` : `DECODE  ${display}`)
      .setColor(decoded ? '#b7f0c8' : '#7ef2d0');
    this.tweens.add({ targets: this.decodeText, scale: { from: 1.15, to: 1 }, duration: 160 });
  }

  /** "X ▣ BLUE" indicator, only on levels that have Bit-Flip blocks. */
  private createPhaseChip(): void {
    const game = this.scene.get(SCENES.GAME) as GameScene;
    if (!game.level?.hasBits) return;
    this.phaseChip = this.add
      .text(GAME.WIDTH - 200, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);
    this.setPhaseChip(game.level.phase);
  }

  private setPhaseChip(phase: 'blue' | 'red'): void {
    if (!this.phaseChip) return;
    this.phaseChip
      .setText(phase === 'blue' ? 'X  ▣ BLUE 0' : 'X  ▣ RED 1')
      .setBackgroundColor(phase === 'blue' ? '#2f6fd6' : '#d93d5c');
    this.tweens.add({ targets: this.phaseChip, scale: { from: 1.25, to: 1 }, duration: 160 });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(
      `SCORE ${gameState.score}   HI ${Math.max(save.highScore, gameState.score)}`,
    );
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    // Cancel the previous toast's pending fade, or it would hide this one early.
    this.toastTimer?.remove(false);
    this.toastTimer = undefined;
    this.toast.setText(text).setAlpha(0);
    if (!text) return;

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        // Short and out of the way: hints sit under the HUD bar, not over the play area.
        this.toastTimer = this.time.delayedCall(Math.min(4000, 1600 + text.length * 25), () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    // Route through GameScene so pausing is refused while dying or finishing.
    (this.scene.get(SCENES.GAME) as GameScene).requestPause();
  }
}

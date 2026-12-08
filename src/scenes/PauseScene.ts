import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';
import { getLevel } from '@/levels/worlds';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();
    this.scene.bringToTop(); // above the HUD, which GameScene brings to the top

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-10); // below the Buttons (depth 0), or it dims them

    this.add
      .text(GAME.WIDTH / 2, 132, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const rule = getLevel(this.levelId)?.rule;
    if (rule) {
      this.add
        .text(GAME.WIDTH / 2, 182, `GOAL: ${rule}`, {
          fontFamily: GAME.FONT,
          fontSize: '14px',
          color: '#ffd166',
          align: 'center',
          wordWrap: { width: 700 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    new Button(this, GAME.WIDTH / 2, 232, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 292, 'Restart level', { onClick: () => this.restart() });
    new Button(this, GAME.WIDTH / 2, 352, 'How to play & scoring', { onClick: () => this.help() });
    new Button(this, GAME.WIDTH / 2, 412, 'Quit to level select', { onClick: () => this.quit() });

    this.add
      .text(
        GAME.WIDTH / 2,
        474,
        'ESC / P  resume      R  restart      H  how to play      Q  quit',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#c9d6e8',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
    this.input.keyboard?.on('keydown-H', () => this.help());
  }

  private help(): void {
    this.scene.pause();
    this.scene.launch(SCENES.HELP, { back: SCENES.PAUSE, overlay: true });
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}

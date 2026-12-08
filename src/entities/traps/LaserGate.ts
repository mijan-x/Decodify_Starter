import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { DTEX } from '@/core/decodeTextures';
import type { GameScene } from '@/scenes/GameScene';
import type { Trap } from './Trap';

export interface LaserGateOptions {
  /** Beam length in tiles, downward from the emitter. */
  h?: number;
  onMs?: number;
  offMs?: number;
  /** Delay before the first cycle, to stagger several gates. */
  offsetMs?: number;
}

const WARN_MS = 450;

/**
 * Firewall laser (the "lock trap"): a vertical beam that switches on and off
 * on a timer. It flickers as a warning before turning on. Deadly while on.
 */
export class LaserGate extends Phaser.GameObjects.Rectangle implements Trap {
  declare body: Phaser.Physics.Arcade.Body;
  private beamOn = false;
  private readonly post: Phaser.GameObjects.Image;

  get deadly(): boolean {
    return this.beamOn;
  }

  constructor(scene: GameScene, x: number, y: number, options: LaserGateOptions = {}) {
    const tiles = Math.max(1, options.h ?? 3);
    const top = y - GAME.TILE_SIZE / 2;
    const height = tiles * GAME.TILE_SIZE;
    super(scene, x, top + height / 2, 8, height, 0xff4d6d, 0.15);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.hazards);
    scene.groups.traps.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);

    this.post = scene.add.image(x, top + 6, DTEX.laserPost).setDepth(DEPTH.hazards + 1);
    this.once('destroy', () => this.post.destroy());

    const onMs = options.onMs ?? 1400;
    const offMs = options.offMs ?? 1400;
    const cycle = () => {
      this.setBeam(false);
      scene.time.delayedCall(Math.max(0, offMs - WARN_MS), () => {
        if (!this.active) return;
        this.setFillStyle(0xff4d6d, 0.45);
        scene.tweens.add({ targets: this, alpha: { from: 0.3, to: 1 }, duration: 75, repeat: 2 });
        scene.time.delayedCall(WARN_MS, () => {
          if (!this.active) return;
          this.setBeam(true);
          scene.time.delayedCall(onMs, () => this.active && cycle());
        });
      });
    };
    scene.time.delayedCall(options.offsetMs ?? 0, () => this.active && cycle());
  }

  private setBeam(on: boolean): void {
    this.beamOn = on;
    this.setAlpha(1);
    this.setFillStyle(0xff4d6d, on ? 0.95 : 0.12);
  }
}

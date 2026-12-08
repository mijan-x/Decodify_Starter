import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';

const SHAKE_MS = 450;
const RESPAWN_MS = 3000;

/**
 * Corrupt block (map tile kind `crumble`). Solid until the hero stands on it,
 * then it shakes, vanishes, and comes back a few seconds later.
 *
 * GameScene collides the hero with `level.crumbles` and calls `step()` on
 * every frame the hero is standing on one.
 */
export class Crumble extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private phase: 'solid' | 'shaking' | 'gone' = 'solid';
  private readonly homeX: number;

  constructor(scene: Phaser.Scene, x: number, y: number, group: Phaser.Physics.Arcade.StaticGroup) {
    super(scene, x, y, TEX.crumble);
    this.homeX = x;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles);
    group.add(this);
  }

  /** The hero is standing on this block. */
  step(): void {
    if (this.phase !== 'solid') return;
    this.phase = 'shaking';
    this.scene.tweens.add({
      targets: this,
      x: { from: this.homeX - 2, to: this.homeX + 2 },
      duration: 50,
      yoyo: true,
      repeat: Math.floor(SHAKE_MS / 100),
      onComplete: () => this.vanish(),
    });
  }

  private vanish(): void {
    this.x = this.homeX;
    this.phase = 'gone';
    this.body.enable = false;
    this.scene.tweens.add({ targets: this, alpha: 0, scale: 0.6, duration: 160 });
    this.scene.time.delayedCall(RESPAWN_MS, () => this.restore());
  }

  private restore(): void {
    if (!this.active) return;
    this.phase = 'solid';
    this.setScale(1);
    this.body.enable = true;
    this.body.updateFromGameObject();
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
  }
}

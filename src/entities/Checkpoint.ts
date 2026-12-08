import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { DTEX } from '@/core/decodeTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Checkpoint post. Touch it and later deaths (that still leave you a life)
 * respawn you here instead of restarting the level. Letters you already
 * decoded are kept.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  reached = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2 - 24, DTEX.checkpoint);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    scene.groups.checkpoints.add(this);
  }

  /** Light it up. Returns false if it was already reached. */
  reach(): boolean {
    if (this.reached) return false;
    this.reached = true;
    this.setTexture(DTEX.checkpointOn);
    this.scene.tweens.add({ targets: this, scaleY: { from: 1.25, to: 1 }, duration: 220 });
    return true;
  }
}

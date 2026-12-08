import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { DTEX } from '@/core/decodeTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The exit firewall: a solid energy wall `h` tiles tall (growing upward from
 * its tile). It opens when the level's password is decoded.
 */
export class FirewallExit extends Phaser.GameObjects.TileSprite {
  declare body: Phaser.Physics.Arcade.StaticBody;
  open = false;

  constructor(scene: GameScene, x: number, y: number, tiles = 4) {
    const h = Math.max(1, tiles) * GAME.TILE_SIZE;
    const bottom = y + GAME.TILE_SIZE / 2;
    super(scene, x, bottom - h / 2, GAME.TILE_SIZE, h, DTEX.firewall);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);
    scene.groups.gates.add(this);
    scene.tweens.add({ targets: this, tilePositionY: -32, duration: 600, repeat: -1 });
  }

  unlock(): void {
    if (this.open) return;
    this.open = true;
    this.body.enable = false;
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: 0.1,
      duration: 420,
      ease: 'Cubic.easeIn',
    });
  }
}

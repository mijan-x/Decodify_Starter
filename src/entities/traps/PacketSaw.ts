import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { DTEX } from '@/core/decodeTextures';
import type { GameScene } from '@/scenes/GameScene';
import type { Trap } from './Trap';

export interface PacketSawOptions {
  /** Travel in tiles (can be negative). 0/0 = a fixed, spinning saw. */
  dx?: number;
  dy?: number;
  /** Pixels per second. */
  speed?: number;
}

/** Packet Saw: a spinning blade that slides back and forth. Deadly to touch. */
export class PacketSaw extends Phaser.Physics.Arcade.Image implements Trap {
  declare body: Phaser.Physics.Arcade.Body;
  readonly deadly = true;

  constructor(scene: GameScene, x: number, y: number, options: PacketSawOptions = {}) {
    super(scene, x, y, DTEX.saw);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.hazards);
    scene.groups.traps.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setCircle(12, 4, 4);

    scene.tweens.add({ targets: this, angle: 360, duration: 600, repeat: -1 });

    const dx = (options.dx ?? 0) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return;
    scene.tweens.add({
      targets: this,
      x: x + dx,
      y: y + dy,
      duration: (distance / Math.max(20, options.speed ?? 110)) * 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { DTEX } from '@/core/decodeTextures';
import type { GameScene } from '@/scenes/GameScene';

export type PowerKind = 'shield' | 'cache';

/**
 * Power-ups. `shield` = Backup Shield (the next hit, spike or pit costs no
 * life). `cache` = 2x Cache (double points for 10 seconds).
 */
export class PowerUp extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  taken = false;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    readonly kind: PowerKind,
  ) {
    super(scene, x, y, kind === 'shield' ? DTEX.shield : DTEX.cache);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);
    scene.groups.pickups.add(this);
    this.body.setAllowGravity(false);
    scene.tweens.add({
      targets: this,
      y: y - 6,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  take(): boolean {
    if (this.taken) return false;
    this.taken = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 2,
      alpha: 0,
      duration: 260,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}

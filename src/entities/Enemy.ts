import Phaser from 'phaser';
import { DEPTH } from '@/config/game';

/**
 * Base class for anything the player can stomp.
 *
 * Subclasses implement `tick(time, delta)` and get physics, death handling and
 * a squashed "defeated" animation for free.
 *
 * Adding a new enemy is three small steps — see docs/CHALLENGES.md, challenge 2.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  /** How fast the enemy patrols, px/s. */
  speed = 60;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.alive) this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /** True once Overclock has powered this enemy up. */
  overclocked = false;
  /** No contact damage until this time (set right after a non-lethal stomp). */
  harmlessUntil = 0;

  /**
   * The hero landed on this enemy. Return true when it is defeated. Override
   * for enemies that take more than one stomp.
   */
  stomp(): boolean {
    this.kill();
    return true;
  }

  /** Overclock: bigger, faster, worth more. Called once per enemy. */
  overclock(): void {
    if (this.overclocked || !this.alive) return;
    this.overclocked = true;
    this.speed *= 1.35;
    this.points = Math.round(this.points * 1.5);
    this.setTint(0xffb3c0);
    this.scene.tweens.add({ targets: this, scale: 1.3, duration: 260, ease: 'Back.easeOut' });
  }

  /** Stomped: flatten, fade, then remove. */
  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.15,
      alpha: 0,
      y: this.y + 10,
      duration: 160,
      onComplete: () => this.destroy(),
    });
  }
}

import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { DTEX } from '@/core/decodeTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A password letter. `index` is its slot in the level's password. Touch the
 * letters in order; a wrong one scrambles their positions (GameScene moves
 * them with `moveTo`).
 */
export class Letter extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  collected = false;
  private readonly label: Phaser.GameObjects.Text;
  private bob?: Phaser.Tweens.Tween;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    readonly char: string,
    readonly index: number,
  ) {
    super(scene, x, y, DTEX.letter);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);
    scene.groups.letters.add(this);
    this.body.setAllowGravity(false);

    this.label = scene.add
      .text(x, y, char, {
        fontFamily: GAME.MONO,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#7ef2d0',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);
    this.once('destroy', () => this.label.destroy());
    this.startBob();
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.label.setPosition(this.x, this.y);
    this.label.setAlpha(this.alpha);
  }

  /** Slide to a new home (used when the letters scramble). */
  moveTo(x: number, y: number): void {
    this.bob?.stop();
    this.scene.tweens.add({
      targets: this,
      x,
      y,
      duration: 380,
      ease: 'Cubic.easeInOut',
      onComplete: () => this.startBob(),
    });
  }

  collect(): void {
    this.collected = true;
    this.body.enable = false;
    this.bob?.stop();
    this.label.setVisible(false);
    this.scene.tweens.add({ targets: this, alpha: 0, scale: 1.8, duration: 220 });
  }

  /** Put a collected letter back (after a wrong order). */
  restore(): void {
    this.collected = false;
    this.body.enable = true;
    this.setScale(1);
    this.label.setVisible(true);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
  }

  private startBob(): void {
    this.bob = this.scene.tweens.add({
      targets: this,
      y: this.y - 4,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

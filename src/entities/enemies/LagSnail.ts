import { DTEX } from '@/core/decodeTextures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Lag Snail: crawls slowly and takes two stomps. The first stomp knocks it
 * into its shell (it stops for a moment); the second defeats it.
 */
export class LagSnail extends Enemy {
  private dir = -1;
  private hp = 2;
  private stunnedUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, DTEX.snail, 0);
    this.body.setSize(28, 20);
    this.body.setOffset(2, 10);
    this.speed = 28;
    this.points = 200;
    scene.groups.enemies.add(this);
  }

  override stomp(): boolean {
    this.hp -= 1;
    if (this.hp <= 0) {
      this.kill();
      return true;
    }
    this.setTexture(DTEX.snailShell);
    this.stunnedUntil = this.scene.time.now + 900;
    this.scene.tweens.add({ targets: this, scaleY: 0.8, duration: 80, yoyo: true });
    return false;
  }

  protected tick(time: number): void {
    if (time < this.stunnedUntil) {
      this.setVelocityX(0);
      return;
    }
    const level = (this.scene as GameScene).level;
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      if (!level.isGroundAt(aheadX, this.body.bottom + 4)) this.dir *= -1;
    }
    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }
}

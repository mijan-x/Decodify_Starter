import { DTEX } from '@/core/decodeTextures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

const BLINK_EVERY_MS = 2000;
const BLINK_TILES = 2;

/**
 * Glitch Bug: patrols like a Walker, but every 2 seconds it flickers and
 * teleports two tiles ahead (only onto ground, never into a wall or a pit).
 */
export class GlitchBug extends Enemy {
  private dir = -1;
  private nextBlink: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, DTEX.bug, 0);
    this.body.setSize(24, 18);
    this.body.setOffset(4, 10);
    this.speed = 70;
    this.points = 150;
    this.nextBlink = scene.time.now + BLINK_EVERY_MS;
    scene.groups.enemies.add(this);
  }

  protected tick(time: number): void {
    const level = (this.scene as GameScene).level;
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      if (!level.isGroundAt(aheadX, this.body.bottom + 4)) this.dir *= -1;

      if (time >= this.nextBlink) {
        this.nextBlink = time + BLINK_EVERY_MS;
        const tile = level.tileSize;
        const targetX = this.x + this.dir * BLINK_TILES * tile;
        const clear =
          !level.isSolidAt(targetX, this.y) && level.isGroundAt(targetX, this.body.bottom + 4);
        if (clear) this.blink(targetX);
      }
    }
    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }

  private blink(targetX: number): void {
    this.scene.tweens.add({
      targets: this,
      alpha: { from: 0.2, to: 1 },
      duration: 60,
      repeat: 2,
      onStart: () => {
        this.x = targetX;
        this.body.reset(targetX, this.y);
      },
    });
  }
}

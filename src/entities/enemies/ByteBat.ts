import { DTEX } from '@/core/decodeTextures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';
import { GAME } from '@/config/game';

export interface ByteBatOptions {
  /** Patrol width in tiles (left-right swing). */
  dx?: number;
  /** Wave height in tiles. */
  dy?: number;
}

/**
 * Byte Bat: flies a figure-of-eight-ish path around its spawn point and
 * ignores gravity and walls. Stomp it from above like any enemy.
 */
export class ByteBat extends Enemy {
  private readonly homeX: number;
  private readonly homeY: number;
  private readonly rangeX: number;
  private readonly rangeY: number;
  private t = Math.random() * 10;

  constructor(scene: GameScene, x: number, y: number, options: ByteBatOptions = {}) {
    super(scene, x, y, DTEX.bat0, 0);
    this.homeX = x;
    this.homeY = y;
    this.rangeX = (options.dx ?? 3) * GAME.TILE_SIZE;
    this.rangeY = (options.dy ?? 0.6) * GAME.TILE_SIZE;
    this.speed = 1;
    this.points = 150;
    this.body.setAllowGravity(false);
    this.body.moves = false; // position is driven below; overlaps still work
    this.body.setImmovable(true);
    this.body.setSize(22, 14);
    this.body.setOffset(5, 6);
    scene.groups.enemies.add(this);
  }

  protected tick(_time: number, delta: number): void {
    this.t += (delta / 1000) * 1.4 * this.speed;
    const prevX = this.x;
    this.x = this.homeX + Math.sin(this.t) * this.rangeX;
    this.y = this.homeY + Math.sin(this.t * 2) * this.rangeY;
    this.setFlipX(this.x > prevX);
    this.setTexture(Math.floor(this.t * 6) % 2 === 0 ? DTEX.bat0 : DTEX.bat1);
  }
}

import type Phaser from 'phaser';

/** Anything in `groups.traps`: touching it while `deadly` costs a life. */
export interface Trap extends Phaser.GameObjects.GameObject {
  readonly deadly: boolean;
}

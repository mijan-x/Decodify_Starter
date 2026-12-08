import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import { Crumble } from '@/entities/Crumble';
import type { BitPhase, LevelDef, TileKind } from '@/types';

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid and one-way runs
 *  - place objects through the entity registry
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;
  /** Bit-Flip bodies, one group per colour. Only the active colour is enabled. */
  readonly bits: Record<BitPhase, Phaser.Physics.Arcade.StaticGroup>;
  readonly crumbles: Phaser.Physics.Arcade.StaticGroup;
  /** Which Bit-Flip colour is solid right now. Levels start blue. */
  phase: BitPhase = 'blue';
  private bitImages: Record<BitPhase, Phaser.GameObjects.Image[]> = { blue: [], red: [] };
  private bitGrid: Record<BitPhase, Set<string>> = { blue: new Set(), red: new Set() };

  goal?: Goal;

  private solidGrid = new Set<string>();
  private onewayGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
    this.bits = { blue: scene.physics.add.staticGroup(), red: scene.physics.add.staticGroup() };
    this.crumbles = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.setPhase('blue');
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  /** True when a walker could stand on this point: solid, one-way or active bit tile. */
  isGroundAt(px: number, py: number): boolean {
    const key = `${Math.floor(px / this.tileSize)},${Math.floor(py / this.tileSize)}`;
    return this.solidGrid.has(key) || this.onewayGrid.has(key) || this.bitGrid[this.phase].has(key);
  }

  /** Ground that cannot vanish (solid or one-way). Used for shield respawns. */
  isSafeGroundAt(px: number, py: number): boolean {
    const key = `${Math.floor(px / this.tileSize)},${Math.floor(py / this.tileSize)}`;
    return this.solidGrid.has(key) || this.onewayGrid.has(key);
  }

  /** True when the level has any Bit-Flip blocks at all. */
  get hasBits(): boolean {
    return this.bitImages.blue.length + this.bitImages.red.length > 0;
  }

  /**
   * True when a rectangle (world pixels) overlaps a block of `phase`. Used to
   * refuse a flip that would make a block appear inside the hero.
   */
  bitOverlaps(phase: BitPhase, left: number, top: number, right: number, bottom: number): boolean {
    const t = this.tileSize;
    for (let y = Math.floor(top / t); y <= Math.floor((bottom - 1) / t); y++) {
      for (let x = Math.floor(left / t); x <= Math.floor((right - 1) / t); x++) {
        if (this.bitGrid[phase].has(`${x},${y}`)) return true;
      }
    }
    return false;
  }

  /** Make `phase` blocks solid and the other colour see-through. */
  setPhase(phase: BitPhase): void {
    this.phase = phase;
    for (const color of ['blue', 'red'] as const) {
      const solid = color === phase;
      for (const child of this.bits[color].getChildren()) {
        const body = (child as Phaser.GameObjects.Rectangle)
          .body as Phaser.Physics.Arcade.StaticBody;
        body.enable = solid;
      }
      const key =
        color === 'blue'
          ? solid
            ? TEX.bitBlue
            : TEX.bitBlueGhost
          : solid
            ? TEX.bitRed
            : TEX.bitRedGhost;
      for (const image of this.bitImages[color]) image.setTexture(key);
    }
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            const exposedTop = this.kindAt(x, y - 1) !== 'solid';
            this.scene.add
              .image(px, py, exposedTop ? TEX.tileGrass : TEX.tileDirt)
              .setDepth(DEPTH.tiles);
            break;
          }
          case 'oneway':
            this.onewayGrid.add(`${x},${y}`);
            this.scene.add.image(px, py, TEX.tileOneway).setDepth(DEPTH.oneway);
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
          case 'bitBlue':
          case 'bitRed': {
            const color: BitPhase = kind === 'bitBlue' ? 'blue' : 'red';
            this.bitGrid[color].add(`${x},${y}`);
            this.bitImages[color].push(
              this.scene.add.image(px, py, TEX.bitBlue).setDepth(DEPTH.tiles),
            );
            break;
          }
          case 'crumble':
            this.spawned.push(new Crumble(this.scene, px, py, this.crumbles));
            break;
        }
      }
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid', false);
      this.buildRunsInRow(y, 'oneway', true);
      this.buildRunsInRow(y, 'bitBlue', false, this.bits.blue);
      this.buildRunsInRow(y, 'bitRed', false, this.bits.red);
    }
  }

  private buildRunsInRow(
    y: number,
    kind: TileKind,
    oneWay: boolean,
    group?: Phaser.Physics.Arcade.StaticGroup,
  ): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const cy = y * this.tileSize + this.tileSize / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        // Only the top face collides: jump up through it, stand on top.
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        (group ?? this.solids).add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    for (const spec of this.def.objects ?? []) {
      const world = {
        ...spec,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      this.spawned.push(object);

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}

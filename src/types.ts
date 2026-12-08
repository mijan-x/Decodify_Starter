/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind =
  | 'solid'
  | 'oneway'
  | 'spike'
  | 'spring'
  /** Bit-Flip blocks: solid only while their colour is the active phase. */
  | 'bitBlue'
  | 'bitRed'
  /** Corrupt block: vanishes shortly after being stood on, then returns. */
  | 'crumble';

/** Which Bit-Flip colour is currently solid. */
export type BitPhase = 'blue' | 'red';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /**
   * Decode rule: the exit firewall stays shut until these letters are
   * collected in order (letters are `letter` objects with a `char`).
   */
  password?: string;
  /** Riddle that hints at the password (shown on the HUD and by the Oracle). */
  riddle?: string;
  /** One-line "how to clear this level", shown at the start and on pause. */
  rule?: string;
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'circuit';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string };
  'bits:flipped': { phase: BitPhase };
  'password:changed': { display: string; decoded: boolean };
  'ai:status': { online: boolean };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  score: number;
  lives: number;
  /** Clear bonuses already added to `score` (complete only). */
  bonuses?: Array<{ label: string; points: number }>;
  /** True when this run set a new high score. */
  newHighScore?: boolean;
}

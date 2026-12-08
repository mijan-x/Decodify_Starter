import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { Crumble } from '@/entities/Crumble';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { SCORE, clearBonuses, stompPoints } from '@/systems/scoring';
import { sfx } from '@/systems/Sfx';
import { TuningPanel } from '@/ui/TuningPanel';
import { DTEX } from '@/core/decodeTextures';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { FirewallExit } from '@/entities/FirewallExit';
import type { Letter } from '@/entities/pickups/Letter';
import type { PowerUp } from '@/entities/pickups/PowerUp';
import type { Trap } from '@/entities/traps/Trap';
import { Password, shuffled } from '@/systems/Password';
import { oracleHint, oracleIntro } from '@/ai/oracle';
import type { LevelDef, RunResult } from '@/types';

const FLIP_BUFFER_MS = 350;

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  /** Packet Saws and Firewall lasers: deadly while `deadly` is true. */
  traps: Phaser.Physics.Arcade.Group;
  /** Backup Shield and 2x Cache. */
  pickups: Phaser.Physics.Arcade.Group;
  /** Password letters. */
  letters: Phaser.Physics.Arcade.Group;
  /** Exit firewalls that open when the password is decoded. */
  gates: Phaser.Physics.Arcade.StaticGroup;
  /** Checkpoint posts. */
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  /** Scene time when the level started (for the speed bonus). */
  private startedAt = 0;

  /** Seconds since the level started (shown by the HUD run timer). */
  get levelSeconds(): number {
    return (this.time.now - this.startedAt) / 1000;
  }

  /** True once the flag is reached (the HUD timer freezes). */
  get levelFinished(): boolean {
    return this.finished;
  }
  /** Stomps chained without touching the ground. */
  private stompChain = 0;
  private coinsInLevel = 0;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.stompChain = 0;
    this.bonuses = [];
    this.newHighScore = false;
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      traps: this.physics.add.group({ allowGravity: false, immovable: true }),
      pickups: this.physics.add.group({ allowGravity: false }),
      letters: this.physics.add.group({ allowGravity: false }),
      gates: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
    };
    this.checkpoint = null;

    // The password must exist before the level spawns its letters.
    this.password = def.password ? new Password(def.password.toUpperCase()) : null;
    this.shielded = false;
    this.cacheUntil = 0;
    this.lockedToastAt = 0;
    this.overclockActive = false;

    this.level = new LevelManager(this, def);
    this.level.build();

    this.coinsInLevel = this.groups.coins.getLength();
    this.startedAt = this.time.now;

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);
    this.lastSafe = { x: spawn.x, y: spawn.y };
    this.aura = this.add
      .image(spawn.x, spawn.y, DTEX.aura)
      .setDepth(DEPTH.player + 1)
      .setVisible(false);

    // Overclock carries across levels once the run score is high enough.
    if (gameState.score >= SCORE.overclockAt) this.activateOverclock(false);

    // Keep the player inside the level's left and right edges. Top and bottom
    // stay open: springs may launch above the map, and pits must still kill.
    this.physics.world.setBoundsCollision(true, true, false, false);
    this.player.body.setCollideWorldBounds(true);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    // AI Oracle: never awaited, so the level is fully playable right now.
    oracleIntro(this);
    oracleHint(this);

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished) {
      this.updateCelebration(time);
      return;
    }
    if (this.dying) return;

    // The world freezes while the tuning panel is open.
    if (this.tuning?.isOpen) return;

    if (input.consumeFlip()) this.flipWantedUntil = time + FLIP_BUFFER_MS;
    if (this.flipWantedUntil > 0) this.tryFlip(time);
    const risingBefore = this.player.body.velocity.y < -60;
    this.player.update(time, delta);
    this.carryRiders();
    const body = this.player.body;
    if (body.blocked.down) {
      this.stompChain = 0;
      // Remember solid ground for Backup Shield respawns.
      if (this.level.isSafeGroundAt(body.center.x, body.bottom + 2)) {
        this.lastSafe = { x: this.player.x, y: this.player.y };
      }
    }
    // Head bonk: hit a ceiling while rising.
    if (risingBefore && body.blocked.up && time > this.bonkAt) {
      this.bonkAt = time + 200;
      sfx.play('bonk');
      this.burst(this.player.x, body.top, 0xdbe7ff, 4);
    }
    this.aura.setPosition(this.player.x, this.player.y).setVisible(this.shielded);
    if (!this.overclockActive && gameState.score >= SCORE.overclockAt) this.activateOverclock(true);

    if (this.player.y > this.level.heightPx + 120) this.killPlayer('pit');
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    // Hold Down to drop through one-way platforms.
    this.physics.add.collider(this.player, this.level.oneways, undefined, () => !input.down);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.level.bits.blue);
    this.physics.add.collider(this.player, this.level.bits.red);
    this.physics.add.collider(this.player, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);
    this.physics.add.overlap(this.player, this.groups.traps, (_p, trap) => {
      if ((trap as unknown as Trap).deadly) this.killPlayer();
    });
    this.physics.add.overlap(this.player, this.groups.pickups, (_p, item) => {
      this.handlePowerUp(item as PowerUp);
    });
    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, post) => {
      const cp = post as Checkpoint;
      if (!cp.reach()) return;
      this.checkpoint = { x: cp.x, y: cp.y };
      sfx.play('oracle');
      this.popup(cp.x, cp.y - 34, 'CHECKPOINT', '#7ef2d0');
      bus.emit('toast', {
        text: 'Checkpoint saved: you will respawn here (your letters are kept).',
      });
    });
    this.physics.add.overlap(this.player, this.groups.letters, (_p, letter) => {
      this.handleLetter(letter as Letter);
    });
    this.physics.add.collider(this.player, this.level.crumbles, (_p, block) => {
      // Only crumble when stood on, not when bumped from the side or below.
      if (this.player.body.blocked.down || this.player.body.touching.down) {
        if (this.player.body.bottom <= (block as Crumble).body.top + 2) (block as Crumble).step();
      }
    });

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.level.bits.blue);
    this.physics.add.collider(this.groups.enemies, this.level.bits.red);
    this.physics.add.collider(this.groups.enemies, this.level.crumbles);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => this.toggleTuning());
    this.input.keyboard?.on('keydown-M', () => {
      const muted = sfx.toggleMute();
      bus.emit('toast', { text: muted ? 'Sound off (M)' : 'Sound on (M)' });
    });
  }

  /** A flip pressed while a block would appear inside the hero waits this long. */
  private flipWantedUntil = 0;

  /**
   * Bit-Flip: swap which colour of block is solid. If a block of the new
   * colour would appear inside the hero, the flip is buffered and applied the
   * moment there is room (players naturally press X while brushing past the
   * next step). Only if it never fits is it refused with a buzz.
   */
  private tryFlip(time: number): void {
    if (!this.level.hasBits) {
      this.flipWantedUntil = 0;
      return;
    }
    const next = this.level.phase === 'blue' ? 'red' : 'blue';
    const b = this.player.body;
    if (this.level.bitOverlaps(next, b.left + 1, b.top + 1, b.right - 1, b.bottom - 1)) {
      if (time < this.flipWantedUntil) return; // keep waiting
      this.flipWantedUntil = 0;
      sfx.play('deny');
      this.player.setTint(0xffe066);
      this.time.delayedCall(120, () => this.player.clearTint());
      bus.emit('toast', { text: "Can't flip: a block would appear inside you" });
      return;
    }
    this.flipWantedUntil = 0;
    this.level.setPhase(next);
    sfx.play('flip');
    const flash = next === 'blue' ? [58, 134, 255] : [255, 77, 109];
    this.cameras.main.flash(90, flash[0], flash[1], flash[2], true);
    bus.emit('bits:flipped', { phase: next });
  }

  /* ------------------------------------------------ decode & power-ups */

  password: Password | null = null;
  shielded = false;
  private cacheUntil = 0;
  private lockedToastAt = 0;
  private overclockActive = false;
  private lastSafe = { x: 0, y: 0 };
  private aura!: Phaser.GameObjects.Image;
  private bonkAt = 0;
  private scrambleUntil = 0;

  /** Seconds of 2x Cache left (0 when inactive). Read by the HUD. */
  get cacheSecondsLeft(): number {
    return Math.max(0, Math.ceil((this.cacheUntil - this.time.now) / 1000));
  }

  /** Score multiplier: 2 while a 2x Cache is active. */
  get multiplier(): number {
    return this.time.now < this.cacheUntil ? 2 : 1;
  }

  private handleLetter(letter: Letter): void {
    if (!this.password || letter.collected || this.time.now < this.scrambleUntil) return;
    const result = this.password.collect(letter.index);
    if (result === 'ignored') return;

    if (result === 'wrong') {
      // Scramble: every letter comes back and they swap places.
      this.scrambleUntil = this.time.now + 700;
      sfx.play('deny');
      this.hitstop(60);
      this.cameras.main.shake(160, 0.006);
      const letters = this.groups.letters.getChildren() as Letter[];
      const spots = shuffled(letters.map((l) => ({ x: l.x, y: l.y })));
      letters.forEach((l, i) => {
        l.restore();
        l.moveTo(spots[i].x, spots[i].y);
      });
      bus.emit('toast', { text: `Wrong order! The letters scrambled. ${this.password.display}` });
      bus.emit('password:changed', { display: this.password.display, decoded: false });
      return;
    }

    letter.collect();
    gameState.addScore(SCORE.letter * this.multiplier);
    sfx.play('oracle');
    this.popup(letter.x, letter.y - 18, letter.char, '#7ef2d0');
    bus.emit('password:changed', { display: this.password.display, decoded: result === 'decoded' });

    if (result === 'decoded') {
      gameState.addScore(SCORE.decoded * this.multiplier);
      sfx.play('gate');
      this.cameras.main.flash(200, 126, 242, 208);
      for (const gate of this.groups.gates.getChildren()) (gate as FirewallExit).unlock();
      bus.emit('toast', {
        text: `DECODED: ${this.password.word}! The firewall is down. Go to the flag!`,
      });
    }
  }

  private handlePowerUp(item: PowerUp): void {
    if (!item.take()) return;
    sfx.play('oracle');
    if (item.kind === 'shield') {
      this.shielded = true;
      this.popup(item.x, item.y - 16, 'BACKUP SHIELD', '#7ef2d0');
      bus.emit('toast', { text: 'Backup Shield: your next hit, spike or fall costs no life.' });
    } else {
      this.cacheUntil = this.time.now + SCORE.cacheSeconds * 1000;
      this.popup(item.x, item.y - 16, '2× POINTS', '#ffd166');
      this.player.setTint(0xffe08a);
      this.time.delayedCall(SCORE.cacheSeconds * 1000, () => {
        if (this.multiplier === 1 && this.player?.active) this.player.clearTint();
      });
    }
  }

  /** Use up the Backup Shield if the hero has one. Returns true if it did. */
  private consumeShield(): boolean {
    if (!this.shielded) return false;
    this.shielded = false;
    this.popup(this.player.x, this.player.y - 30, 'SHIELD SAVED YOU', '#7ef2d0');
    this.burst(this.player.x, this.player.y, 0x7ef2d0, 12);
    return true;
  }

  /** Overclock: every enemy grows and speeds up once the run score is high. */
  private activateOverclock(announce: boolean): void {
    this.overclockActive = true;
    for (const child of this.groups.enemies.getChildren()) (child as Enemy).overclock();
    if (announce) {
      sfx.play('gate');
      this.cameras.main.shake(200, 0.004);
      bus.emit('toast', {
        text: `OVERCLOCK! ${SCORE.overclockAt}+ points: enemies are bigger and faster (and worth more).`,
      });
    }
  }

  /** Where the hero respawns after a death, once a checkpoint is reached. */
  private checkpoint: { x: number; y: number } | null = null;

  private respawnAtCheckpoint(): void {
    if (!this.checkpoint || this.finished) return;
    this.player.revive(this.checkpoint.x, this.checkpoint.y - 8, this.time.now);
    this.lastSafe = { x: this.checkpoint.x, y: this.checkpoint.y - 8 };
    this.dying = false;
    input.clearTransient();
    this.cameras.main.flash(160, 126, 242, 208);
    oracleHint(this);
  }

  /** A tiny freeze that sells an impact. */
  private hitstop(ms: number): void {
    if (this.physics.world.isPaused) return;
    this.physics.pause();
    this.time.delayedCall(ms, () => {
      if (!this.tuning?.isOpen) this.physics.resume();
    });
  }

  /** Open or close the tuning panel. The game freezes while it is open. */
  private toggleTuning(): void {
    if (this.finished || this.dying) return;
    if (!this.tuning) this.tuning = new TuningPanel(this, () => this.toggleTuning());
    const open = this.tuning.toggle();
    if (open) {
      this.physics.pause();
      this.tweens.pauseAll();
      this.anims.pauseAll();
    } else {
      this.physics.resume();
      this.tweens.resumeAll();
      this.anims.resumeAll();
      input.clearTransient();
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    if (this.multiplier > 1) gameState.addScore(SCORE.coin * (this.multiplier - 1));
    sfx.play('coin');
    this.popup(coin.x, coin.y - 10, `+${SCORE.coin * this.multiplier}`, '#ffe9a8');
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.finished || this.dying) return;
    if (this.time.now < enemy.harmlessUntil) return;

    const player = this.player;
    // A stomp needs the player to have been ABOVE the enemy on the previous
    // physics step and to be moving down now. The old check (bottom within
    // 18px of the enemy top) also fired when knockback dropped the player onto
    // an enemy's side, killing it and awarding points for getting hit.
    // The hero's centre must also be over the enemy, so clipping a corner
    // while knocked back does not count.
    const prevBottom = player.body.prev.y + player.body.height;
    const overEnemy =
      Math.abs(player.body.center.x - enemy.body.center.x) < enemy.body.halfWidth + 6;
    const stomping = player.body.velocity.y > 0 && prevBottom <= enemy.body.top + 4 && overEnemy;

    if (stomping) {
      const defeated = enemy.stomp();
      player.bounce();
      if (!defeated) {
        // Tough enemy (Lag Snail): no points yet, and no contact damage while
        // the hero bounces off it.
        enemy.harmlessUntil = this.time.now + 350;
        sfx.play('bonk');
        this.popup(enemy.x, enemy.y - 20, 'HIT!', '#ffd166');
        return;
      }
      this.stompChain += 1;
      const points = stompPoints(enemy.points, this.stompChain) * this.multiplier;
      gameState.addScore(points);
      sfx.play('stomp');
      this.popup(
        enemy.x,
        enemy.y - 20,
        this.stompChain > 1 ? `+${points}  x${this.stompChain}!` : `+${points}`,
        '#d9c8ff',
      );
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    sfx.play('hurt');
    this.hitstop(70);
    this.cameras.main.shake(90, 0.006);
    this.burst(player.x, player.y, 0xff6b6b, 5);
    if (this.consumeShield()) return;
    gameState.recordDeath(this.levelDef.id, 'enemy');
    if (!gameState.loseLife()) this.gameOver();
    else oracleHint(this);
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    sfx.play('spring');
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  /**
   * Lose a life (or the Backup Shield). Hazards are ignored while the hero is
   * still blinking from a hit; falling into a pit never is.
   */
  private killPlayer(cause: 'hazard' | 'pit' = 'hazard'): void {
    if (this.dying || this.finished) return;
    if (cause === 'hazard' && this.player.isInvulnerable(this.time.now)) return;
    if (this.shielded) {
      // Backup Shield: no life lost, respawn on the last solid ground.
      this.consumeShield();
      sfx.play('hurt');
      this.hitstop(90);
      this.player.body.reset(this.lastSafe.x, this.lastSafe.y);
      this.player.hurt(this.player.x, this.time.now);
      this.player.body.setVelocity(0, -200);
      this.cameras.main.flash(160, 126, 242, 208);
      return;
    }
    this.dying = true;
    this.hitstop(80);
    gameState.recordDeath(this.levelDef.id, cause);

    this.player.kill();
    sfx.play('die');
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (!alive) this.gameOver();
      else if (this.checkpoint) this.respawnAtCheckpoint();
      else this.scene.restart({ levelId: this.levelDef.id });
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.newHighScore = save.recordHighScore(gameState.score);
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    if (this.password && !this.password.decoded) {
      if (this.time.now > this.lockedToastAt) {
        this.lockedToastAt = this.time.now + 2500;
        sfx.play('deny');
        bus.emit('toast', {
          text: `Firewall locked. Decode the password first: ${this.password.display}`,
        });
      }
      return;
    }
    this.finished = true;

    // Keep the body enabled so a player who touched the flag mid-air falls
    // and lands instead of freezing in the sky. Input stops here.
    this.player.body.setVelocityX(0);
    this.player.body.setAccelerationX(0);

    // Clear bonuses go into the score before bests and high score are saved.
    this.bonuses = clearBonuses({
      seconds: (this.time.now - this.startedAt) / 1000,
      hits: gameState.levelHits,
      coinsTaken: gameState.levelCoins,
      coinsTotal: this.coinsInLevel,
    });
    for (const bonus of this.bonuses) gameState.addScore(bonus.points);
    this.newHighScore = save.recordHighScore(gameState.score);

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.celebrate(!next);
    this.time.delayedCall(next ? 1700 : 3200, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      bonuses: outcome === 'complete' ? this.bonuses : undefined,
      newHighScore: this.newHighScore,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  /** Pause from outside the scene (HUD pause button). */
  requestPause(): void {
    this.pauseGame();
  }

  private pauseGame(): void {
    if (this.finished || this.dying || !this.scene.isActive()) return;
    if (this.tuning?.isOpen) {
      this.toggleTuning(); // Esc closes the tuning panel first
      return;
    }
    sfx.play('pause');
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* -------------------------------------------------------- celebration */

  private nextHopAt = 0;
  private bonuses: RunResult['bonuses'] = [];
  private newHighScore = false;

  /** Flash, confetti and a banner. The final level gets a bigger show. */
  private celebrate(finalLevel: boolean): void {
    const cam = this.cameras.main;
    sfx.play(finalLevel ? 'win' : 'clear');
    cam.flash(180, 255, 255, 255);
    cam.zoomTo(1.12, 500, 'Sine.easeOut');
    this.nextHopAt = this.time.now + 250;

    const colors = [0x7ef2d0, 0xffd166, 0xff8ba5, 0x9a6cff, 0x6cc6ff];
    const waves = finalLevel ? 8 : 3;
    for (let i = 0; i < waves; i++) {
      this.time.delayedCall(i * 260, () => {
        const x = this.player.x + Phaser.Math.Between(-140, 140);
        const y = this.player.y - Phaser.Math.Between(40, 160);
        this.burst(x, y, colors[i % colors.length], finalLevel ? 22 : 14);
      });
    }

    const banner = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 70, finalLevel ? 'YOU DECODED IT!' : 'LEVEL CLEAR!', {
        fontFamily: GAME.FONT,
        fontSize: finalLevel ? '58px' : '46px',
        fontStyle: 'bold',
        color: finalLevel ? '#ffd166' : '#b7f0c8',
        stroke: '#0b1220',
        strokeThickness: 9,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay)
      .setScale(0.2)
      .setAlpha(0);
    this.tweens.add({
      targets: banner,
      scale: 1,
      alpha: 1,
      duration: 380,
      ease: 'Back.easeOut',
    });
  }

  /** Runs while finished: the hero lands, then hops for joy. */
  private updateCelebration(time: number): void {
    const body = this.player.body;
    if (!body.enable) return;
    if (body.blocked.down) {
      this.player.play('player-idle', true);
      if (time >= this.nextHopAt) {
        body.setVelocityY(-360);
        this.nextHopAt = time + 520;
      }
    } else {
      this.player.play(body.velocity.y < 0 ? 'player-jump' : 'player-fall', true);
    }
  }

  /* ------------------------------------------------------------ effects */

  /** Floating score text, e.g. "+100". */
  private popup(x: number, y: number, text: string, color: string): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#0b1220',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects);
    this.tweens.add({
      targets: label,
      y: y - 34,
      alpha: 0,
      duration: 700,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}

import { registerEntity } from '@/core/Registry';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Walker } from '@/entities/enemies/Walker';
import { ByteBat } from '@/entities/enemies/ByteBat';
import { GlitchBug } from '@/entities/enemies/GlitchBug';
import { LagSnail } from '@/entities/enemies/LagSnail';
import { Checkpoint } from '@/entities/Checkpoint';
import { FirewallExit } from '@/entities/FirewallExit';
import { Letter } from '@/entities/pickups/Letter';
import { PowerUp } from '@/entities/pickups/PowerUp';
import { LaserGate } from '@/entities/traps/LaserGate';
import { PacketSaw } from '@/entities/traps/PacketSaw';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

/* Corrupted Sector cast ------------------------------------------------ */

registerEntity('enemy.bug', (scene, spec) => new GlitchBug(scene, spec.x, spec.y));
registerEntity('enemy.snail', (scene, spec) => new LagSnail(scene, spec.x, spec.y));
registerEntity(
  'enemy.bat',
  (scene, spec) =>
    new ByteBat(scene, spec.x, spec.y, {
      dx: spec.dx === undefined ? undefined : Number(spec.dx),
      dy: spec.dy === undefined ? undefined : Number(spec.dy),
    }),
);
registerEntity(
  'trap.saw',
  (scene, spec) =>
    new PacketSaw(scene, spec.x, spec.y, {
      dx: Number(spec.dx ?? 0),
      dy: Number(spec.dy ?? 0),
      speed: spec.speed === undefined ? undefined : Number(spec.speed),
    }),
);
registerEntity(
  'trap.laser',
  (scene, spec) =>
    new LaserGate(scene, spec.x, spec.y, {
      h: spec.h === undefined ? undefined : Number(spec.h),
      onMs: spec.onMs === undefined ? undefined : Number(spec.onMs),
      offMs: spec.offMs === undefined ? undefined : Number(spec.offMs),
      offsetMs: spec.offsetMs === undefined ? undefined : Number(spec.offsetMs),
    }),
);
registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));
registerEntity('power.shield', (scene, spec) => new PowerUp(scene, spec.x, spec.y, 'shield'));
registerEntity('power.cache', (scene, spec) => new PowerUp(scene, spec.x, spec.y, 'cache'));
registerEntity('letter', (scene, spec) => {
  const char = String(spec.char ?? '?').toUpperCase();
  const index =
    spec.index === undefined ? (scene.password?.word.indexOf(char) ?? -1) : Number(spec.index);
  return new Letter(scene, spec.x, spec.y, char, index);
});
registerEntity(
  'firewall',
  (scene, spec) => new FirewallExit(scene, spec.x, spec.y, Number(spec.h ?? 4)),
);

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.

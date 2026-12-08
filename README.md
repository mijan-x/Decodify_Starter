# Decodify: Corrupted Sector

**Decode December Online Preliminary Hackathon 2026.** A Phaser 3 + TypeScript platformer built on the Decodify starter.

You are a debug bot repairing a game world that has been corrupted. Flip reality between **Blue** and **Red**, decode passwords to break through firewalls, and climb out of a stack overflow. An AI **Oracle** watches how you play and helps when you get stuck, and the game still runs fully when the AI is offline.

**▶ Play online:** https://decodify-starter-pi.vercel.app/ (mirror: https://mijan-x.github.io/Decodify_Starter/). The hosted builds have no API key, so the Oracle runs on its built-in offline lines.

**🎬 Demo video (3 min):** https://mijan-x.github.io/Decodify_Starter/demo.mp4

## Run it

Requires **Node 22.12+**.

```bash
npm install
npm run dev        # open the printed URL, press Enter twice
npm run check      # full submission gate (must exit 0)
```

On Windows PowerShell use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd run check`.

**Judges:** press **`U`** on Level Select to unlock every level, then **1–5** to jump straight in.

## How to play

| Action                                             | Keys                                                                |
| :------------------------------------------------- | :------------------------------------------------------------------ |
| Move                                               | `A` / `D` or `←` / `→`                                              |
| Jump (hold for higher)                             | `Space`, `W`, `Z` or `↑`                                            |
| **Bit-Flip** (new)                                 | **`X`**, also `K` or `Shift`                                        |
| Drop through a wooden plank (new)                  | `S` or `↓`                                                          |
| Pause (shows the level goal; `Q` there quits)      | `Esc` or `P`                                                        |
| Restart level                                      | `R`                                                                 |
| **How to Play & scoring screen** (new)             | **`H`** on the title screen or Level Select, or from the pause menu |
| **Sound on / off** (new)                           | **`M`**                                                             |
| Tuning panel (now pauses the game, mouse-friendly) | `~`                                                                 |
| Unlock all levels (Level Select)                   | `U`                                                                 |

## Levels and how to clear them

| Level                          | Goal                                                                                  | What it adds                                                                                             |
| :----------------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| **1-1 First Steps**            | Reach the flag                                                                        | Stomping, pits, spikes                                                                                   |
| **1-2 The Toolkit**            | Reach the flag                                                                        | Springs, moving platform                                                                                 |
| **1-3 Boot Sequence** _(new)_  | **Decode BIT** (collect B → I → T in order) to open the firewall, then reach the flag | Teaches Bit-Flip: walls, a safe red bridge, a mid-air flip over a pit, Corrupt blocks, Lag Snail         |
| **1-4 Stack Overflow** _(new)_ | Climb to the top and **decode BYTE**                                                  | Vertical climb between walls, flip stairs, Byte Bats, Packet Saw, timed lasers, 2 checkpoints, 2 shields |
| **1-5 Kernel Panic** _(new)_   | **Decode DEBUG**: the letters are placed **out of order**, so plan your route         | Glitch Bugs, laser gates, crumbling bridge under a saw, 3 checkpoints                                    |

Levels get harder in order: 1-3 places the letters in the order you meet them, 1-4 makes you climb under pressure, and 1-5 scrambles the order so you must skip letters and come back.

## Original mechanics

- **Bit-Flip:** `B` (Blue, "0") and `R` (Red, "1") tiles. Only one colour is solid at a time; the other is a dashed ghost you pass through. Flip in mid-air to land on the other colour. A flip that would put a block inside the hero waits up to 0.35 s for room instead of failing. HUD chip shows the active colour.
- **Decode rule:** levels 3–5 have a password and a riddle (top-left). Touch its letters **in order** to bring down the red firewall in front of the flag. A wrong letter **scrambles every letter's position**. The flag will not finish the level while the firewall is up.
- **Corrupt blocks** (`C`): shake when stood on, vanish after 0.45 s, return after 3 s.
- **Checkpoints:** glowing posts. Later deaths respawn you there and keep the letters you decoded.
- **Overclock:** once the run score reaches 3000, every enemy grows 1.3×, moves faster and is worth 1.5× points.

### New cast

| Thing           | JSON type                                       | Behaviour                                                           |
| :-------------- | :---------------------------------------------- | :------------------------------------------------------------------ |
| Glitch Bug      | `enemy.bug`                                     | Patrols, and every 2 s blinks two tiles ahead (only onto ground)    |
| Byte Bat        | `enemy.bat` (`dx`, `dy`)                        | Flies a looping path; stomp it                                      |
| Lag Snail       | `enemy.snail`                                   | Slow; takes **two** stomps                                          |
| Packet Saw      | `trap.saw` (`dx`, `dy`, `speed`)                | Spinning blade on a path; deadly                                    |
| Firewall laser  | `trap.laser` (`h`, `onMs`, `offMs`, `offsetMs`) | Switches on/off on a timer, flickers as a warning first             |
| Backup Shield   | `power.shield`                                  | Next hit, spike or fall costs no life; respawn on last solid ground |
| 2× Cache        | `power.cache`                                   | Double points for 10 s                                              |
| Password letter | `letter` (`char`)                               | Part of the level's `password`                                      |
| Exit firewall   | `firewall` (`h`)                                | Solid until the password is decoded                                 |
| Checkpoint      | `checkpoint`                                    | Respawn point                                                       |

## Scoring rulebook

| Event                         | Points                                      |
| :---------------------------- | :------------------------------------------ |
| Coin                          | +10                                         |
| Stomp                         | +100 (×2, ×3… when chained without landing) |
| Password letter / full decode | +50 / +250                                  |
| Reach the flag                | +200                                        |
| Speed bonus (HUD `TIME` timer) | +300, minus 5 per second                   |
| No damage taken               | +150                                        |
| Every coin in the level       | +100                                        |
| 2× Cache                      | doubles points for 10 s                     |

The result screen lists every bonus. The **high score** is saved and shown on the title screen, HUD and results.

## AI Oracle (bonus track) and offline behaviour

`src/ai/oracle.ts` uses the starter's `src/ai/client.ts` (any OpenAI-compatible `/v1` endpoint; we used **Cerebras** with a Qwen model).

- **Level start:** the model writes the Oracle NPC's 3 lines from the level's goal, hazards and riddle. It is told never to say the password, and any line containing it is dropped.
- **Every 2nd death in a level:** the model gives one tip based on how you died (pit, trap or enemy). It shows as `ORACLE (AI): …`.
- **Offline fallback:** hand-written lines and tips are always shown first. If the endpoint is missing, slow (no reply in 2.5 s), wrong or down, the game keeps them and never waits. Replies are length-checked, `<think>` blocks are stripped, and results are discarded if the scene has moved on.
- **Status badge** (bottom-left): `ORACLE AI ● online` or `ORACLE ○ offline: built-in lines`.

Tested with no key, with a mocked endpoint and with a failing endpoint: no errors in any case.

### Turn the AI on (local only)

Copy `.env.example` to **`.env.local`** (git-ignored; **never commit it, never put a key on GitHub**), fill in the key and model, and restart `npm run dev`:

```
VITE_AI_BASE_URL=/llm/v1
VITE_AI_API_KEY=your-key
VITE_AI_MODEL=your-model-id
FREELLMAPI_URL=https://api.cerebras.ai
```

**Judges, to try the AI:** any OpenAI-compatible `/v1` endpoint works. With a free Cerebras key use `VITE_AI_MODEL=qwen-3.8-27b`; with FreeLLMAPI keep the starter defaults (`FREELLMAPI_URL=http://localhost:3001`, `VITE_AI_MODEL=auto`). Then open level 3, 4 or 5: the badge turns `● online`, the Oracle's lines change, and dying twice shows an `ORACLE (AI):` tip. Delete `.env.local` (or stop the endpoint) and restart to see the offline fallback.

## Bugs fixed in the starter

- Coins and score could be farmed by dying and re-collecting.
- Walking left at the spawn fell off the map.
- Knockback onto an enemy counted as a stomp: enemies vanished and gave points for getting hit.
- Touching the flag mid-air froze the hero in the sky.
- Arrow keys, `A`/`D` and `Space` never reached Phaser's menu handlers.
- Level Select kept stale cards after `U` or a return visit, so 1–9 started the wrong card.
- Level cards ran off screen with 4+ levels.
- Springs lost 55 % of their launch unless jump was held.
- Pause/Help buttons were drawn under their own dim overlay.
- Hint toasts were hidden early by a stale timer.
- Walkers jittered on one-way platforms.
- `Down` to drop through planks was documented but not implemented.
- The tuning panel did not pause the game.
- Coins over pits sat where no jump could reach them.

## Asset credits

- **All art is procedural:** hero, enemies, tiles, Bit-Flip blocks, saws, lasers and UI are drawn in code (`src/core/textures.ts`, `src/core/decodeTextures.ts`). No image files were added.
- **All sound is synthesized** with the Web Audio API (`src/systems/Sfx.ts`). No audio files.
- **Fonts:** system fonts only.
- **Starter kit** by Forkship (Decode December Hackathon). **Engine:** [Phaser 3](https://phaser.io) (MIT).

## Tests

`npm run check` runs the identity check, secret scan, level validation, type check, 41 unit tests and the production build. The unit tests cover the password rule, scoring and high score, Bit-Flip tile validation, level re-entry snapshots and Oracle hint cadence. `npm run test:e2e` runs the Playwright smoke tests.

## Where the code is

```text
src/ai/oracle.ts               AI Oracle + offline fallback
src/systems/Password.ts        decode rule (pure, unit-tested)
src/systems/scoring.ts         scoring rulebook
src/systems/Sfx.ts             synthesized sound effects
src/systems/LevelManager.ts    Bit-Flip and Corrupt tiles
src/entities/enemies/          GlitchBug, ByteBat, LagSnail (+ starter Walker)
src/entities/traps/            PacketSaw, LaserGate
src/entities/pickups/          PowerUp (shield, cache), Letter
src/entities/                  Checkpoint, FirewallExit, Crumble
src/scenes/HelpScene.ts        How to Play & scoring screen
src/levels/world1/1-3..1-5.json  new levels
```

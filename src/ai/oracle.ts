import { ask, askLines, aiConfig } from '@/ai/client';
import { bus } from '@/core/EventBus';
import type { Npc } from '@/entities/Npc';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The Oracle: runtime AI dialogue and hints with an offline fallback.
 *
 * What the model decides: the Oracle's greeting lines for a level, and a
 * one-line tip after the player dies twice in a level.
 * What the game guarantees: authored lines are shown first and stay if the
 * model is slow, wrong or offline. Requests never block the game loop, every
 * reply is length-checked, and results are dropped if the scene has moved on.
 */

const SYSTEM =
  'You are the Oracle, a friendly debug AI living inside the 2D platformer "Decodify". ' +
  'The hero is a debug bot repairing a corrupted world. Be short, warm and concrete. ' +
  'No emojis, no quotes, no markdown.';

/** Fallback tips by level, then by how the player died. */
const LEVEL_TIPS: Record<string, string[]> = {
  '1-1': ['Land on enemies from above to stomp them.', 'Jump a little before the edge of a pit.'],
  '1-2': [
    'Springs launch you high: aim before you land.',
    'Ride the moving platform; do not chase it.',
  ],
  '1-3': [
    'Press X in mid-air to make the next colour solid.',
    'Collect B, then I, then T. Order matters.',
  ],
  '1-4': ['Flip right after you jump, not before.', 'Wait for the laser to switch off, then go.'],
  '1-5': [
    'D comes first: skip the E at the start, come back later.',
    'Touch the posts: they are checkpoints.',
  ],
};
const CAUSE_TIPS = {
  pit: 'Jump from the very edge and hold the button for full height.',
  hazard: 'Saws and lasers follow a rhythm. Watch one cycle before you move.',
  enemy: 'Stomp from directly above, or jump over enemies.',
};

let online: boolean | null = null; // null = not tried yet
const introCache = new Map<string, string[]>();

/** True when an AI endpoint is configured at all. */
export function aiConfigured(): boolean {
  const { apiKey, baseUrl } = aiConfig();
  return apiKey.length > 0 || !baseUrl.startsWith('/llm');
}

export function aiOnline(): boolean | null {
  return online;
}

function setOnline(value: boolean): void {
  online = value;
  bus.emit('ai:status', { online: value });
}

/** Keep only short, printable lines. */
function clean(lines: string[] | null, max: number, maxLen: number): string[] | null {
  if (!lines) return null;
  const out = lines
    .map((l) => l.replace(/^["'“”\s]+|["'“”\s]+$/g, '').trim())
    .filter((l) => l.length > 0 && l.length <= maxLen)
    .slice(0, max);
  return out.length > 0 ? out : null;
}

function context(scene: GameScene): string {
  const def = scene.levelDef;
  const types = [...new Set((def.objects ?? []).map((o) => o.type))].join(', ');
  const pw = scene.password;
  return [
    `Level ${def.id} "${def.name}". Goal: ${def.rule ?? 'reach the flag'}.`,
    pw
      ? `Password puzzle: riddle "${def.riddle ?? ''}". Letters found so far: "${pw.found}" of ${pw.word.length}.`
      : '',
    `Things in this level: ${types}.`,
    'Controls: arrows/A-D move, Space jumps, X flips which colour of block (Blue or Red) is solid.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Level start: AI rewrites the Oracle NPC's lines (authored lines stay until then). */
export function oracleIntro(scene: GameScene): void {
  const npc = (scene.groups.npcs.getChildren() as Npc[]).find((n) => n.npcName === 'Oracle');
  if (!npc) return;
  const id = scene.levelDef.id;
  const cached = introCache.get(id);
  if (cached) {
    npc.setLines(cached);
    return;
  }
  if (!aiConfigured()) {
    setOnline(false);
    return;
  }
  const password = scene.password?.word;
  void askLines(
    `${context(scene)}\nWrite exactly 3 lines the Oracle says to the hero at the start of this level, ` +
      `each under 70 characters. Line 1 greets them, line 2 warns about one danger in this level, ` +
      `line 3 ${password ? 'restates the riddle in new words WITHOUT saying the answer' : 'gives one practical tip'}. ` +
      `One line per row, nothing else.`,
    { system: SYSTEM, temperature: 0.8, maxTokens: 300 },
  ).then((raw) => {
    let lines = clean(raw, 3, 80);
    // Never let the model spoil the password.
    if (lines && password) lines = lines.filter((l) => !l.toUpperCase().includes(password));
    if (!lines || lines.length === 0) {
      setOnline(false);
      return;
    }
    setOnline(true);
    introCache.set(id, lines);
    if (npc.active) npc.setLines(lines);
  });
}

/**
 * After every 2nd death in a level: show a tip. The authored tip appears if
 * the model has not answered within 2.5 s; an AI tip replaces nothing that is
 * already on screen for longer than that.
 */
export function oracleHint(scene: GameScene): void {
  if (!gameState.hintDue) return;
  gameState.hintDue = false;
  const id = scene.levelDef.id;
  const deaths = gameState.deaths[id] ?? 0;
  const cause = gameState.lastDeathCause;
  const tips = LEVEL_TIPS[id] ?? [];
  const fallback = tips.length > 0 ? tips[(deaths / 2 - 1) % tips.length] : CAUSE_TIPS[cause];

  let shown = false;
  const askedAt = Date.now();
  const show = (text: string, fromAi: boolean) => {
    if (shown) return;
    shown = true;
    // Wait until the HUD (relaunched on restart) is listening and its
    // level-intro toast has appeared, then replace it with the tip.
    const wait = Math.max(0, 900 - (Date.now() - askedAt));
    setTimeout(() => {
      if (!scene.sys.isActive()) return;
      bus.emit('toast', { text: `ORACLE${fromAi ? ' (AI)' : ''}: ${text}` });
    }, wait);
  };
  const timer = setTimeout(() => show(fallback, false), 2500);

  if (!aiConfigured()) {
    clearTimeout(timer);
    setOnline(false);
    show(fallback, false);
    return;
  }
  const how = {
    pit: 'fell into a pit',
    hazard: 'hit a saw, laser or spikes',
    enemy: 'was hit by an enemy',
  }[cause];
  void ask(
    `${context(scene)}\nThe hero has lost ${deaths} lives here; the last time they ${how}. ` +
      `Give ONE practical tip under 90 characters to get past this. Do not reveal the password.`,
    { system: SYSTEM, temperature: 0.6, maxTokens: 200 },
  ).then((raw) => {
    let tip = clean(raw ? [raw.split(/\r?\n/)[0]] : null, 1, 120)?.[0] ?? null;
    if (tip && scene.password && tip.toUpperCase().includes(scene.password.word)) tip = null;
    setOnline(Boolean(tip));
    clearTimeout(timer);
    show(tip ?? fallback, Boolean(tip));
  });
}

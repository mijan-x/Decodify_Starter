/**
 * The Decodify scoring rulebook. One place for every number, so the How to
 * Play screen, the result screen and the game can never disagree.
 */

export const SCORE = {
  coin: 10,
  stomp: 100,
  levelClear: 200,
  /** Time bonus starts here and drops per second; never below zero. */
  timeBonusMax: 300,
  timeBonusPerSecond: 5,
  noHitBonus: 150,
  allCoinsBonus: 100,
  letter: 50,
  decoded: 250,
  /** Run score at which every enemy powers up (Overclock). */
  overclockAt: 3000,
  /** Seconds of double points from a 2x Cache. */
  cacheSeconds: 10,
} as const;

/** Rulebook lines shown on the How to Play screen. */
export const RULEBOOK: Array<[string, string]> = [
  ['Coin', `+${SCORE.coin}`],
  ['Stomp an enemy', `+${SCORE.stomp}`],
  ['Chain stomps without landing', 'x2, x3, x4 ...'],
  ['Reach the flag', `+${SCORE.levelClear}`],
  [
    'Speed bonus',
    `+${SCORE.timeBonusMax}, minus ${SCORE.timeBonusPerSecond} per second (to 0 at ${SCORE.timeBonusMax / SCORE.timeBonusPerSecond}s)`,
  ],
  ['No damage taken', `+${SCORE.noHitBonus}`],
  ['Every coin in the level', `+${SCORE.allCoinsBonus}`],
  ['Password letter (in order)', `+${SCORE.letter}, decode it: +${SCORE.decoded}`],
  ['2× Cache power-up', `double points for ${SCORE.cacheSeconds}s`],
  ['Overclock', `at ${SCORE.overclockAt} pts enemies grow, but are worth 1.5×`],
];

/** Points for a stomp that is the Nth in a chain (1-based). */
export function stompPoints(base: number, chain: number): number {
  return base * Math.max(1, chain);
}

export interface ClearStats {
  seconds: number;
  hits: number;
  coinsTaken: number;
  coinsTotal: number;
}

export interface Bonus {
  label: string;
  points: number;
}

/** Bonuses earned for clearing a level. Only non-zero bonuses are listed. */
export function clearBonuses(stats: ClearStats): Bonus[] {
  const time = Math.max(
    0,
    Math.round(SCORE.timeBonusMax - SCORE.timeBonusPerSecond * Math.max(0, stats.seconds)),
  );
  const bonuses: Bonus[] = [
    { label: 'Level clear', points: SCORE.levelClear },
    { label: `Speed (${Math.round(stats.seconds)}s)`, points: time },
    { label: 'No damage', points: stats.hits === 0 ? SCORE.noHitBonus : 0 },
    {
      label: 'All coins',
      points:
        stats.coinsTotal > 0 && stats.coinsTaken >= stats.coinsTotal ? SCORE.allCoinsBonus : 0,
    },
  ];
  return bonuses.filter((bonus) => bonus.points > 0);
}

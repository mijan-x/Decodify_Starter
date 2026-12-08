/**
 * The Decode rule: collect the password letters IN ORDER. A wrong letter
 * scrambles the attempt: progress resets and the letters swap places.
 * Pure logic, no Phaser, so it is unit-tested.
 */
export type PasswordResult = 'next' | 'wrong' | 'decoded' | 'ignored';

export class Password {
  private progress = 0;

  constructor(readonly word: string) {}

  get decoded(): boolean {
    return this.word.length > 0 && this.progress >= this.word.length;
  }

  /** Letters found so far, e.g. "BY" for BYTE. */
  get found(): string {
    return this.word.slice(0, this.progress);
  }

  /** "B Y _ _" for the HUD. */
  get display(): string {
    return [...this.word].map((c, i) => (i < this.progress ? c : '_')).join(' ');
  }

  /** The letter at `index` (its slot in the word) was touched. */
  collect(index: number): PasswordResult {
    if (this.decoded) return 'ignored';
    if (index < this.progress) return 'ignored'; // already collected
    if (index === this.progress) {
      this.progress += 1;
      return this.decoded ? 'decoded' : 'next';
    }
    this.progress = 0;
    return 'wrong';
  }
}

/** Fisher-Yates shuffle of positions, with an injectable RNG for tests. */
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

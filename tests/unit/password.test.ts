import { describe, expect, it } from 'vitest';
import { Password, shuffled } from '@/systems/Password';

describe('Password (decode rule)', () => {
  it('accepts letters in order and reports decoded', () => {
    const p = new Password('BIT');
    expect(p.collect(0)).toBe('next');
    expect(p.collect(1)).toBe('next');
    expect(p.display).toBe('B I _');
    expect(p.collect(2)).toBe('decoded');
    expect(p.decoded).toBe(true);
  });

  it('a wrong letter resets progress', () => {
    const p = new Password('BYTE');
    p.collect(0);
    expect(p.collect(2)).toBe('wrong');
    expect(p.found).toBe('');
    expect(p.display).toBe('_ _ _ _');
  });

  it('ignores letters already collected and anything after decoding', () => {
    const p = new Password('AB');
    p.collect(0);
    expect(p.collect(0)).toBe('ignored');
    p.collect(1);
    expect(p.collect(0)).toBe('ignored');
  });

  it('shuffles without losing items', () => {
    const items = [1, 2, 3, 4, 5];
    const out = shuffled(items, () => 0.3);
    expect([...out].sort()).toEqual(items);
  });
});

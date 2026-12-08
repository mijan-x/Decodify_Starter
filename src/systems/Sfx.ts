/**
 * Tiny synthesized sound effects (WebAudio). No audio files, nothing to
 * license, nothing to preload. Every call is safe: when audio is unavailable
 * or muted it simply does nothing.
 *
 *   import { sfx } from '@/systems/Sfx';
 *   sfx.play('coin');
 *
 * M toggles mute (persisted).
 */

export type SfxName =
  | 'jump'
  | 'coin'
  | 'stomp'
  | 'hurt'
  | 'die'
  | 'spring'
  | 'clear'
  | 'win'
  | 'click'
  | 'pause'
  | 'flip'
  | 'gate'
  | 'oracle'
  | 'deny'
  | 'bonk';

const MUTE_KEY = 'decodify.mute.v1';

interface Note {
  /** Start offset in seconds. */
  at: number;
  freq: number;
  /** Frequency at the end of the note (slides). */
  to?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
}

const SOUNDS: Record<SfxName, Note[]> = {
  jump: [{ at: 0, freq: 300, to: 620, dur: 0.12, type: 'square', vol: 0.12 }],
  coin: [
    { at: 0, freq: 988, dur: 0.06, type: 'square', vol: 0.1 },
    { at: 0.06, freq: 1319, dur: 0.14, type: 'square', vol: 0.1 },
  ],
  stomp: [{ at: 0, freq: 220, to: 70, dur: 0.14, type: 'triangle', vol: 0.3 }],
  hurt: [{ at: 0, freq: 330, to: 120, dur: 0.22, type: 'sawtooth', vol: 0.14 }],
  die: [
    { at: 0, freq: 523, to: 392, dur: 0.15, type: 'square', vol: 0.12 },
    { at: 0.15, freq: 392, to: 262, dur: 0.15, type: 'square', vol: 0.12 },
    { at: 0.3, freq: 262, to: 110, dur: 0.35, type: 'square', vol: 0.12 },
  ],
  spring: [{ at: 0, freq: 180, to: 900, dur: 0.22, type: 'sine', vol: 0.25 }],
  clear: [523, 659, 784, 1047].map((freq, i) => ({
    at: i * 0.1,
    freq,
    dur: i === 3 ? 0.35 : 0.1,
    type: 'square' as OscillatorType,
    vol: 0.11,
  })),
  win: [523, 659, 784, 1047, 784, 1047, 1319].map((freq, i) => ({
    at: i * 0.12,
    freq,
    dur: i === 6 ? 0.6 : 0.12,
    type: 'square' as OscillatorType,
    vol: 0.11,
  })),
  click: [{ at: 0, freq: 660, dur: 0.04, type: 'square', vol: 0.07 }],
  pause: [{ at: 0, freq: 440, to: 330, dur: 0.1, type: 'triangle', vol: 0.15 }],
  flip: [{ at: 0, freq: 880, to: 440, dur: 0.08, type: 'square', vol: 0.09 }],
  gate: [
    { at: 0, freq: 196, dur: 0.12, type: 'sawtooth', vol: 0.1 },
    { at: 0.12, freq: 392, dur: 0.25, type: 'sawtooth', vol: 0.1 },
  ],
  deny: [
    { at: 0, freq: 140, dur: 0.09, type: 'square', vol: 0.12 },
    { at: 0.1, freq: 110, dur: 0.12, type: 'square', vol: 0.12 },
  ],
  bonk: [{ at: 0, freq: 160, to: 90, dur: 0.08, type: 'triangle', vol: 0.25 }],
  oracle: [
    { at: 0, freq: 1175, dur: 0.07, type: 'sine', vol: 0.12 },
    { at: 0.08, freq: 1568, dur: 0.12, type: 'sine', vol: 0.12 },
  ],
};

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private _muted = false;

  constructor() {
    try {
      this._muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this._muted = false;
    }
    if (typeof window === 'undefined') return;
    // Browsers only allow audio after a user gesture.
    const unlock = () => {
      this.ensure();
      void this.ctx?.resume();
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  get muted(): boolean {
    return this._muted;
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    try {
      localStorage.setItem(MUTE_KEY, this._muted ? '1' : '0');
    } catch {
      // storage unavailable: mute still works for this session
    }
    return this._muted;
  }

  play(name: SfxName): void {
    if (this._muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    for (const note of SOUNDS[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + note.at;
      const end = start + note.dur;
      osc.type = note.type ?? 'square';
      osc.frequency.setValueAtTime(note.freq, start);
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, end);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.vol ?? 0.1, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const Ctor =
        typeof window !== 'undefined'
          ? (window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
          : undefined;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }
}

export const sfx = new Sfx();

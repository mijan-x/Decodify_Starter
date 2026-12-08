import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { RULEBOOK } from '@/systems/scoring';
import { Button } from '@/ui/Button';

interface HelpData {
  /** Scene to return to. */
  back?: string;
  /** True when opened on top of a paused scene (Pause menu). */
  overlay?: boolean;
}

const CONTROLS: Array<[string, string]> = [
  ['A / D  or  ← →', 'move'],
  ['Space / W / Z / ↑', 'jump (hold for higher)'],
  ['S / ↓', 'drop through wooden planks'],
  ['Esc / P', 'pause'],
  ['R', 'restart level'],
  ['X  (or K / Shift)', 'Bit-Flip: swap which colour, Blue or Red, is solid'],
  ['M', 'sound on / off'],
  ['~', 'tuning panel (game pauses)'],
];

/**
 * How to Play: controls and the scoring rulebook.
 * Open with H on the title screen or level select, or from the pause menu.
 */
export class HelpScene extends Phaser.Scene {
  private data_: HelpData = {};

  constructor() {
    super(SCENES.HELP);
  }

  create(data: HelpData): void {
    this.data_ = data ?? {};
    this.scene.bringToTop();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x0b1220, data?.overlay ? 0.96 : 1)
      .setOrigin(0)
      .setDepth(-10); // below the Buttons (depth 0), or it dims them

    this.add
      .text(GAME.WIDTH / 2, 44, 'HOW TO PLAY', {
        fontFamily: GAME.FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.column(60, 'CONTROLS', CONTROLS, '#7ef2d0');
    this.column(500, 'SCORING', RULEBOOK, '#ffd166');

    this.add
      .text(
        GAME.WIDTH / 2,
        398,
        [
          'Reach the flag to clear a level. You have 3 lives per run.',
          'From level 3: DECODE the password. Collect its letters IN ORDER to open the red firewall.',
          'A wrong letter scrambles them all. The riddle (top left) tells you the word.',
          'Lag Snail: 2 stomps. Saws, lasers, spikes and pits cost a life; a Backup Shield saves one.',
        ].join('\n'),
        {
          fontFamily: GAME.FONT,
          fontSize: '13px',
          color: '#c9d6e8',
          align: 'center',
          lineSpacing: 3,
        },
      )
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 510, 'Got it  (Esc)', {
      primary: true,
      onClick: () => this.close(),
    });

    this.input.keyboard?.on('keydown-ESC', () => this.close());
    this.input.keyboard?.on('keydown-H', () => this.close());
    this.input.keyboard?.on('keydown-ENTER', () => this.close());
  }

  private column(x: number, title: string, rows: Array<[string, string]>, color: string): void {
    this.add
      .text(x, 90, title, { fontFamily: GAME.MONO, fontSize: '15px', color })
      .setDepth(DEPTH.overlay);
    rows.forEach(([left, right], i) => {
      const y = 118 + i * 27;
      this.add
        .text(x, y, left, { fontFamily: GAME.MONO, fontSize: '12px', color: '#ffffff' })
        .setDepth(DEPTH.overlay);
      this.add
        .text(x + 4, y + 13, right, {
          fontFamily: GAME.FONT,
          fontSize: '12px',
          color: '#9fb4cc',
          wordWrap: { width: 400 },
        })
        .setDepth(DEPTH.overlay);
    });
  }

  private close(): void {
    const back = this.data_.back ?? SCENES.TITLE;
    if (this.data_.overlay) {
      this.scene.resume(back);
      this.scene.stop();
    } else {
      this.scene.start(back);
    }
  }
}

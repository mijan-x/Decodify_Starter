import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import {
  TUNING,
  TUNING_KEYS,
  TUNING_META,
  resetTuning,
  saveTuningOverrides,
  type TuningKey,
} from '@/config/physics';
import { bus } from '@/core/EventBus';

/**
 * Live physics tuning panel. Toggle with `~`. The game freezes while it is
 * open (GameScene pauses physics, tweens and animations).
 *
 * Mouse: click a row to select it, click − / + to adjust, click the buttons at
 * the bottom to reset or close.
 * Keyboard: [ / ] or ↑ / ↓ choose a value, - / = or ← / → adjust, 0 resets.
 *
 * Dial in the jump while playing, then copy the final numbers into
 * src/config/physics.ts.
 */
export class TuningPanel {
  private container: Phaser.GameObjects.Container;
  private rows: Array<{ key: TuningKey; label: Phaser.GameObjects.Text }> = [];
  private index = 0;
  private open = false;

  constructor(
    private scene: Phaser.Scene,
    private onClose: () => void,
  ) {
    const width = 420;
    const rowH = 22;
    const height = 92 + TUNING_KEYS.length * rowH;
    const x = GAME.WIDTH - width / 2 - 16;
    const y = Math.min(64 + height / 2, GAME.HEIGHT - height / 2 - 6); // below the HUD bar
    const left = -width / 2 + 14;
    const top = -height / 2 + 12;

    const bg = scene.add
      .rectangle(0, 0, width, height, 0x0b1220, 0.94)
      .setStrokeStyle(2, 0x3a465a, 1)
      .setInteractive(); // swallow clicks so they don't reach the game

    const title = scene.add.text(left, top, 'TUNING  ·  game paused', {
      fontFamily: GAME.MONO,
      fontSize: '13px',
      color: '#ffd166',
    });

    const children: Phaser.GameObjects.GameObject[] = [bg, title];

    TUNING_KEYS.forEach((key, i) => {
      const rowY = top + 28 + i * rowH;
      const label = scene.add
        .text(left, rowY, '', { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.select(i));
      const minus = this.button(width / 2 - 62, rowY + 7, '−', () => this.adjust(i, -1));
      const plus = this.button(width / 2 - 28, rowY + 7, '+', () => this.adjust(i, 1));
      this.rows.push({ key, label });
      children.push(label, minus, plus);
    });

    const footY = height / 2 - 26;
    children.push(
      scene.add.text(left, footY - 18, 'keys: ↑↓ select  ←→ adjust  0 reset  ~ close', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      }),
      this.button(-60, footY + 6, ' Reset all ', () => this.resetAll()),
      this.button(70, footY + 6, ' Close ~ ', () => this.onClose()),
    );

    this.container = scene.add
      .container(x, y, children)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay)
      .setVisible(false);

    scene.input.keyboard?.on('keydown', this.onKey);
    this.refresh();
  }

  toggle(): boolean {
    this.open = !this.open;
    this.container.setVisible(this.open);
    if (this.open) {
      bus.emit('toast', { text: '' }); // clear any hint so it can't cover the panel
      this.refresh();
    }
    return this.open;
  }

  get isOpen(): boolean {
    return this.open;
  }

  destroy(): void {
    this.scene.input.keyboard?.off('keydown', this.onKey);
    this.container.destroy();
  }

  private button(x: number, y: number, text: string, onClick: () => void): Phaser.GameObjects.Text {
    const button = this.scene.add
      .text(x, y, text, {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#0b1220',
        backgroundColor: '#dbe7ff',
        padding: { x: 7, y: 2 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setBackgroundColor('#ffd166'));
    button.on('pointerout', () => button.setBackgroundColor('#dbe7ff'));
    button.on('pointerdown', onClick);
    return button;
  }

  private select(i: number): void {
    this.index = (i + TUNING_KEYS.length) % TUNING_KEYS.length;
    this.refresh();
  }

  private adjust(i: number, direction: 1 | -1): void {
    this.index = i;
    const key = TUNING_KEYS[i];
    const meta = TUNING_META[key];
    const next = Phaser.Math.Clamp(TUNING[key] + meta.step * direction, meta.min, meta.max);
    TUNING[key] = meta.step < 1 ? Math.round(next * 100) / 100 : Math.round(next);
    saveTuningOverrides();
    bus.emit('tuning:changed', { key, value: TUNING[key] });
    this.refresh();
  }

  private resetAll(): void {
    resetTuning();
    bus.emit('tuning:changed', { key: 'all', value: 0 });
    this.refresh();
  }

  private onKey = (event: KeyboardEvent): void => {
    if (!this.open) return;

    switch (event.code) {
      case 'BracketLeft':
      case 'ArrowUp':
        this.select(this.index - 1);
        break;
      case 'BracketRight':
      case 'ArrowDown':
        this.select(this.index + 1);
        break;
      case 'Minus':
      case 'ArrowLeft':
        this.adjust(this.index, -1);
        break;
      case 'Equal':
      case 'ArrowRight':
        this.adjust(this.index, 1);
        break;
      case 'Digit0':
        this.resetAll();
        break;
    }
  };

  private refresh(): void {
    this.rows.forEach(({ key, label }, i) => {
      const meta = TUNING_META[key];
      const marker = i === this.index ? '▶' : ' ';
      const value = meta.step < 1 ? TUNING[key].toFixed(2) : Math.round(TUNING[key]).toString();
      label.setText(`${marker} ${meta.label.padEnd(20, ' ')} ${value.padStart(6, ' ')}`);
      label.setColor(i === this.index ? '#ffd166' : '#dbe7ff');
    });
  }
}

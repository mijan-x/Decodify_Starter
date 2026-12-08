import type Phaser from 'phaser';

/**
 * Procedural art for the Corrupted Sector cast: enemies, traps, power-ups,
 * password letters and the exit firewall. Drawn once at boot, no files.
 */
export const DTEX = {
  bug: 'glitch-bug',
  bat0: 'byte-bat-0',
  bat1: 'byte-bat-1',
  snail: 'lag-snail',
  snailShell: 'lag-snail-shell',
  saw: 'packet-saw',
  laserPost: 'laser-post',
  shield: 'power-shield',
  cache: 'power-cache',
  letter: 'password-letter',
  firewall: 'firewall-tile',
  aura: 'shield-aura',
  checkpoint: 'checkpoint',
  checkpointOn: 'checkpoint-on',
} as const;

type Ctx = CanvasRenderingContext2D;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function eyes(ctx: Ctx, x: number, y: number, gap: number, r = 3) {
  for (const dx of [0, gap]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + dx, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(x + dx - 1, y - 1, 2, 3);
  }
}

export function createDecodeTextures(scene: Phaser.Scene): void {
  // Glitch Bug: a jittery green beetle with RGB split stripes.
  make(scene, DTEX.bug, 32, 32, (ctx) => {
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(5, 11, 24, 15);
    ctx.fillStyle = '#3a86ff';
    ctx.fillRect(3, 9, 24, 15);
    ctx.fillStyle = '#2bd47d';
    ctx.fillRect(4, 10, 24, 16);
    ctx.fillStyle = '#1a8f52';
    ctx.fillRect(4, 22, 24, 4);
    ctx.fillStyle = '#0b1220';
    for (const x of [7, 14, 21]) ctx.fillRect(x, 26, 3, 4);
    ctx.fillRect(15, 10, 2, 12);
    eyes(ctx, 10, 15, 12);
  });

  // Byte Bat: two wing frames.
  for (const [key, up] of [
    [DTEX.bat0, true],
    [DTEX.bat1, false],
  ] as const) {
    make(scene, key, 32, 24, (ctx) => {
      ctx.fillStyle = '#6d3fd6';
      ctx.beginPath();
      if (up) {
        ctx.moveTo(1, 4);
        ctx.lineTo(11, 12);
        ctx.lineTo(21, 12);
        ctx.lineTo(31, 4);
        ctx.lineTo(25, 16);
        ctx.lineTo(7, 16);
      } else {
        ctx.moveTo(1, 20);
        ctx.lineTo(11, 11);
        ctx.lineTo(21, 11);
        ctx.lineTo(31, 20);
        ctx.lineTo(25, 13);
        ctx.lineTo(7, 13);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#9a6cff';
      ctx.fillRect(10, 7, 12, 11);
      eyes(ctx, 13, 11, 6, 2);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 7px monospace';
      ctx.fillText('01', 12, 22);
    });
  }

  // Lag Snail: slow and tanky.
  const snail = (shellOnly: boolean) => (ctx: Ctx) => {
    if (!shellOnly) {
      ctx.fillStyle = '#9bd06b';
      ctx.fillRect(2, 22, 28, 8);
      ctx.fillRect(2, 12, 6, 12);
      eyes(ctx, 4, 10, 0, 2.5);
    }
    ctx.fillStyle = shellOnly ? '#ffb347' : '#d9822b';
    ctx.beginPath();
    ctx.arc(19, 17, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4214';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(19, 17, 6, 0, Math.PI * 1.6);
    ctx.stroke();
    if (shellOnly) {
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(14, 8);
      ctx.lineTo(18, 14);
      ctx.lineTo(15, 18);
      ctx.stroke();
    }
  };
  make(scene, DTEX.snail, 32, 32, snail(false));
  make(scene, DTEX.snailShell, 32, 32, snail(true));

  // Packet Saw: a spinning blade.
  make(scene, DTEX.saw, 32, 32, (ctx) => {
    ctx.fillStyle = '#c9d1d9';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 15.5 : 11;
      ctx.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(16, 16, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(16, 16, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Firewall laser emitter.
  make(scene, DTEX.laserPost, 32, 12, (ctx) => {
    ctx.fillStyle = '#3d4450';
    ctx.fillRect(4, 0, 24, 12);
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(12, 3, 8, 6);
  });

  // Backup Shield power-up.
  make(scene, DTEX.shield, 26, 26, (ctx) => {
    ctx.fillStyle = 'rgba(126, 242, 208, 0.35)';
    ctx.beginPath();
    ctx.arc(13, 13, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7ef2d0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(13, 6);
    ctx.lineTo(19, 9);
    ctx.lineTo(18, 16);
    ctx.lineTo(13, 20);
    ctx.lineTo(8, 16);
    ctx.lineTo(7, 9);
    ctx.closePath();
    ctx.fill();
  });

  // Aura drawn around a shielded hero.
  make(scene, DTEX.aura, 44, 44, (ctx) => {
    ctx.strokeStyle = 'rgba(126, 242, 208, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(22, 22, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(126, 242, 208, 0.15)';
    ctx.fill();
  });

  // 2x Cache power-up.
  make(scene, DTEX.cache, 26, 26, (ctx) => {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(2, 2, 22, 22);
    ctx.fillStyle = '#e0a526';
    ctx.fillRect(2, 20, 22, 4);
    ctx.fillStyle = '#0b1220';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2×', 13, 12);
  });

  // Password letter tile (the letter itself is a Text object on top).
  make(scene, DTEX.letter, 30, 30, (ctx) => {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, 30, 30);
    ctx.strokeStyle = '#7ef2d0';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 28, 28);
    ctx.fillStyle = 'rgba(126, 242, 208, 0.18)';
    ctx.fillRect(3, 3, 24, 24);
  });

  // Checkpoint: a small antenna post, grey until reached, then glowing teal.
  for (const [key, on] of [
    [DTEX.checkpoint, false],
    [DTEX.checkpointOn, true],
  ] as const) {
    make(scene, key, 24, 48, (ctx) => {
      ctx.fillStyle = '#3d4450';
      ctx.fillRect(10, 12, 4, 36);
      ctx.fillRect(4, 44, 16, 4);
      ctx.fillStyle = on ? '#7ef2d0' : '#6b7686';
      ctx.beginPath();
      ctx.arc(12, 9, 7, 0, Math.PI * 2);
      ctx.fill();
      if (on) {
        ctx.strokeStyle = 'rgba(126, 242, 208, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(12, 9, 11, -0.8, 0.8);
        ctx.stroke();
      }
    });
  }

  // Exit firewall tile: red striped energy wall.
  make(scene, DTEX.firewall, 32, 32, (ctx) => {
    ctx.fillStyle = 'rgba(255, 77, 109, 0.55)';
    ctx.fillRect(0, 0, 32, 32);
    ctx.strokeStyle = 'rgba(255, 210, 220, 0.85)';
    ctx.lineWidth = 3;
    for (let i = -32; i < 32; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 32);
      ctx.lineTo(i + 32, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(0, 0, 3, 32);
    ctx.fillRect(29, 0, 3, 32);
  });
}

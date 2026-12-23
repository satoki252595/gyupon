/** The demo's pictures, painted with canvas 2D: an atlas of round festival faces, and the night. */
import type { Frame } from '../gfx/batch';
import type { PaintFn } from '../shell';

export const ATLAS = { w: 1024, h: 512 };
const S = 160;
export const faces: Frame[] = Array.from({ length: 6 }, (_, i) => ({ x: i * S, y: 0, w: S, h: S }));
export const star: Frame = { x: 0, y: 176, w: 96, h: 96 };
export const glow: Frame = { x: 112, y: 176, w: 128, h: 128 };
export const petal: Frame = { x: 256, y: 176, w: 64, h: 64 };
export const dot: Frame = { x: 336, y: 176, w: 64, h: 64 };
export const lantern: Frame = { x: 416, y: 170, w: 140, h: 190 };
/** A pixel the painter always inks. */
export const PROBE = [80, 90] as const;

const SKIN = ['#ff6b5e', '#ffd45c', '#fff3df', '#6fd6ff', '#ff9ecb', '#9be36b'];
const EDGE = ['#c03a3a', '#d9962a', '#d8b98e', '#2f91cf', '#d9629b', '#57a836'];

export const paintAtlas: PaintFn = (c) => {
  c.clearRect(0, 0, ATLAS.w, ATLAS.h);
  c.lineJoin = c.lineCap = 'round';
  faces.forEach((f, i) => {
    c.save();
    c.translate(f.x + S / 2, f.y + S / 2);
    const g = c.createRadialGradient(-20, -26, 8, 0, 0, 72);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, SKIN[i]!);
    g.addColorStop(1, EDGE[i]!);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 70, 0, 7);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = '#2a1840';
    c.stroke();
    // eyes, cheeks, mouth
    c.fillStyle = '#2a1840';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 24, 2, 7.5, 11, 0, 0, 7);
      c.fill();
    }
    c.fillStyle = '#fff';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(s * 24 - 2.5, -3, 3.4, 0, 7);
      c.fill();
    }
    c.fillStyle = 'rgba(255,90,110,.45)';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 42, 18, 10, 6.5, 0, 0, 7);
      c.fill();
    }
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 14, 11, 0.25, Math.PI - 0.25);
    c.stroke();
    // a twisted headband on every second one
    if (i % 2 === 0) {
      c.lineWidth = 13;
      c.strokeStyle = '#ffffff';
      c.beginPath();
      c.arc(0, 26, 72, Math.PI * 1.22, Math.PI * 1.78);
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = '#3f6fd8';
      for (let k = 0; k < 6; k++) {
        const a = Math.PI * (1.26 + 0.096 * k);
        c.beginPath();
        c.moveTo(Math.cos(a) * 66, 26 + Math.sin(a) * 66);
        c.lineTo(Math.cos(a + 0.06) * 78, 26 + Math.sin(a + 0.06) * 78);
        c.stroke();
      }
    }
    c.restore();
  });
  c.save();
  c.translate(star.x + 48, star.y + 48);
  c.fillStyle = '#fff';
  c.beginPath();
  for (let k = 0; k < 10; k++) c.lineTo(Math.sin((k * Math.PI) / 5) * (k % 2 ? 18 : 44), -Math.cos((k * Math.PI) / 5) * (k % 2 ? 18 : 44));
  c.fill();
  c.restore();
  const soft = (f: Frame, edge: number): void => {
    const r = f.w / 2;
    const g = c.createRadialGradient(f.x + r, f.y + r, 0, f.x + r, f.y + r, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(edge, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(f.x, f.y, f.w, f.h);
  };
  soft(glow, 0.25);
  soft(dot, 0.85);
  c.fillStyle = '#fff';
  c.beginPath();
  c.ellipse(petal.x + 32, petal.y + 32, 28, 15, 0.5, 0, 7);
  c.fill();
  // paper lantern
  c.save();
  c.translate(lantern.x + 70, lantern.y + 95);
  const lg = c.createRadialGradient(0, 0, 8, 0, 0, 78);
  lg.addColorStop(0, '#fff2b0');
  lg.addColorStop(0.5, '#ff9a4a');
  lg.addColorStop(1, '#e2413c');
  c.fillStyle = lg;
  c.beginPath();
  c.ellipse(0, 0, 60, 70, 0, 0, 7);
  c.fill();
  c.strokeStyle = 'rgba(120,20,30,.4)';
  c.lineWidth = 3;
  for (let k = -3; k <= 3; k++) {
    c.beginPath();
    c.ellipse(0, k * 18, 60 * Math.sqrt(1 - (k * 18) ** 2 / 4900), 6, 0, 0, Math.PI);
    c.stroke();
  }
  c.fillStyle = '#2a1840';
  c.fillRect(-26, -80, 52, 14);
  c.fillRect(-26, 66, 52, 14);
  c.restore();
};

export const BG = { w: 512, h: 1024 };
/** The night sky with a hill of stalls; covers the screen, cropped at the sides. */
export const paintNight: PaintFn = (c) => {
  const g = c.createLinearGradient(0, 0, 0, BG.h);
  g.addColorStop(0, '#120e35');
  g.addColorStop(0.45, '#3a2468');
  g.addColorStop(0.75, '#8a3f7c');
  g.addColorStop(1, '#4a2550');
  c.fillStyle = g;
  c.fillRect(0, 0, BG.w, BG.h);
  let s = 7;
  const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) {
    c.fillStyle = `rgba(255,255,255,${0.2 + 0.6 * r()})`;
    c.fillRect(r() * BG.w, r() * BG.h * 0.55, 1.5 + 1.5 * r(), 1.5 + 1.5 * r());
  }
  c.fillStyle = '#2b1748';
  c.beginPath();
  c.moveTo(0, 700);
  c.quadraticCurveTo(140, 600, 270, 672);
  c.quadraticCurveTo(400, 610, 512, 690);
  c.lineTo(512, 1024);
  c.lineTo(0, 1024);
  c.fill();
  for (let i = 0; i < 7; i++) {
    const x = i * 78 - 10;
    c.fillStyle = 'rgba(255,190,90,.35)';
    c.fillRect(x + 6, 742, 58, 40);
    for (let k = 0; k < 5; k++) {
      c.fillStyle = (k + i) % 2 ? '#fff0dc' : '#e2524c';
      c.fillRect(x + k * 14, 718, 14, 26);
    }
  }
  const fl = c.createLinearGradient(0, 780, 0, BG.h);
  fl.addColorStop(0, '#6a3a5e');
  fl.addColorStop(1, '#32193f');
  c.fillStyle = fl;
  c.fillRect(0, 780, BG.w, BG.h - 780);
};

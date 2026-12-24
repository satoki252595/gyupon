/**
 * wear: the presents the friends put on: one small picture each, painted in the units of the cast
 * (body half-width 32) around the point where it sits. A friend is known by its colour and face, so
 * nothing here covers more than about a third of a body or gives it another colour.
 */
import { Atlas } from './atlas';

type G = CanvasRenderingContext2D;
type Slot = 'head' | 'face' | 'neck';
/** Where things sit, per friend. Head: x, y, scale, tilt. */
interface Anchor { head: readonly [number, number, number, number]; eye: readonly [number, number]; neck: readonly [number, number] }
const ANCHOR: readonly Anchor[] = [
  { head: [-9, -29, 1, -0.22], eye: [14.5, -1], neck: [0, 26] },
  { head: [0, -38, 1, 0], eye: [12.5, -3], neck: [0, 27] },
  { head: [-17, -35, 0.95, -0.35], eye: [11.5, 2], neck: [0, 26] },
  { head: [0, -33, 0.9, 0], eye: [17, -27], neck: [0, 19] },
];
/** Room of a picture in each place: no pixels are read back to find it. */
const ROOM = { head: { x: -30, y: -42, w: 64, h: 54 }, face: { x: -35, y: -18, w: 70, h: 36 }, neck: { x: -29, y: -13, w: 58, h: 38 } } as const;
const TAU = Math.PI * 2, L = '#35122f', RED = '#ff3355', SUN = '#ffe23f';
const put = (g: G, fill: string, line = L, w = 2.6): void => { g.strokeStyle = line; g.lineWidth = w * 2; g.lineJoin = 'round'; g.stroke(); g.fillStyle = fill; g.fill(); };
const ell = (g: G, x: number, y: number, rx: number, ry = rx, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
const poly = (g: G, p: readonly number[]): void => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.closePath(); };
const star = (g: G, x: number, y: number, r: number): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, d = i % 2 ? r * 0.5 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); };
const dots = (g: G, c: string, list: readonly (readonly [number, number, number])[]): void => { g.fillStyle = c; for (const [x, y, r] of list) { ell(g, x, y, r); g.fill(); } };
const flower = (g: G, x: number, y: number, r: number, c: string): void => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; ell(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8); put(g, c, L, 1.6); } ell(g, x, y, r * 0.65); put(g, SUN, L, 1.2); };
const line = (g: G, c: string, w: number): void => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };

/** `ex`: half the distance of the eyes, for what sits on them. */
const ART: Record<string, { slot: Slot; draw: (g: G, ex: number) => void }> = {
  hana: { slot: 'head', draw: (g) => { flower(g, -8, -4, 8, '#ff7ab8'); flower(g, 9, -7, 6, '#fff'); } },
  mugi: { slot: 'head', draw: (g) => { ell(g, 0, 0, 24, 7); put(g, '#ffd66b'); g.beginPath(); g.moveTo(-14, -1); g.bezierCurveTo(-13, -22, 13, -22, 14, -1); g.closePath(); put(g, '#ffe08a'); g.fillStyle = RED; g.fillRect(-13.5, -7, 27, 5); } },
  tongari: { slot: 'head', draw: (g) => { poly(g, [-14, 2, 0, -28, 14, 2]); put(g, '#7a5cff'); dots(g, SUN, [[-4, -6, 2.6], [5, -2, 2.6], [0, -17, 2.6]]); ell(g, 0, -29, 5); put(g, SUN); } },
  megane: { slot: 'face', draw: (g, ex) => { for (const s of [-1, 1]) { ell(g, s * ex, 0, 11.5); g.fillStyle = 'rgba(190,235,255,.18)'; g.fill(); line(g, '#2a1036', 6.5); line(g, '#ff4f7a', 3); } g.beginPath(); g.moveTo(-ex + 11, -1); g.quadraticCurveTo(0, -5, ex - 11, -1); line(g, '#2a1036', 3); } },
  neko: { slot: 'head', draw: (g) => { for (const s of [-1, 1]) { poly(g, [s * 6, 0, s * 20, -19, s * 24, 4]); put(g, '#3d2a4a'); poly(g, [s * 11, -1, s * 19, -12, s * 21, 1]); g.fillStyle = '#ff9fbc'; g.fill(); } } },
  tai: { slot: 'neck', draw: (g) => { for (const s of [-1, 1]) { poly(g, [0, 0, s * 14, -8.4, s * 14, 8.4]); put(g, RED); } ell(g, 0, 0, 4.2); put(g, RED); } },
  usa: { slot: 'head', draw: (g) => { for (const s of [-1, 1]) { ell(g, s * 9, -18, 6.5, 19, s * 0.28); put(g, '#fff'); ell(g, s * 9, -18, 3, 13, s * 0.28); g.fillStyle = '#ff9fbc'; g.fill(); } } },
  maf: { slot: 'neck', draw: (g) => { g.beginPath(); g.moveTo(-25, -5); g.quadraticCurveTo(0, 5, 25, -5); g.lineTo(24, 4); g.quadraticCurveTo(0, 14, -24, 4); g.closePath(); put(g, '#ff5a3c'); g.beginPath(); g.roundRect(9, 4, 11, 17, 3); put(g, '#ff5a3c'); g.fillStyle = '#fff'; g.fillRect(9, 12, 11, 3.5); } },
  futaba: { slot: 'head', draw: (g) => { g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -12); g.lineCap = 'round'; line(g, '#0d432c', 8); line(g, '#3fae4e', 3.6); for (const s of [-1, 1]) { ell(g, s * 10, -16, 11, 6, s * -0.45); put(g, '#7be05a', '#0d432c'); } } },
  hoshime: { slot: 'face', draw: (g, ex) => { g.lineJoin = 'round'; for (const s of [-1, 1]) { star(g, s * ex, 0, 15); line(g, L, 6); line(g, '#ff4f9e', 3.4); } } },
  kinoko: { slot: 'head', draw: (g) => { g.beginPath(); g.moveTo(-22, 2); g.bezierCurveTo(-22, -28, 22, -28, 22, 2); g.quadraticCurveTo(0, -5, -22, 2); put(g, '#ff4a4a'); dots(g, '#fff', [[-11, -9, 4], [3, -15, 5], [13, -6, 3.5]]); } },
  mizutama: { slot: 'neck', draw: (g) => { poly(g, [-24, -5, 24, -5, 0, 19]); put(g, '#2fa8ff'); dots(g, '#fff', [[-12, -1, 2.4], [0, 2, 2.4], [12, -1, 2.4], [-5, 9, 2.4], [6, 8, 2.4]]); } },
  ichigo: { slot: 'head', draw: (g) => { g.beginPath(); g.moveTo(-19, 2); g.bezierCurveTo(-25, -22, 25, -22, 19, 2); g.closePath(); put(g, '#ff3b62'); g.fillStyle = '#ffe27a'; for (const [x, y] of [[-10, -5], [0, -10], [10, -5], [-2, -2]] as const) { ell(g, x, y, 1.6, 2.2); g.fill(); } poly(g, [-11, -14, -3, -16, 0, -25, 3, -16, 11, -14, 0, -12]); put(g, '#5fd650', '#0d432c', 1.6); } },
  hiyoko: { slot: 'head', draw: (g) => { poly(g, [-5, -20, -3, -28, 0, -22, 3, -28, 5, -20]); put(g, RED, L, 1.6); ell(g, 0, -9, 14, 13); put(g, SUN); dots(g, L, [[-5, -10, 2.2], [5, -10, 2.2]]); dots(g, '#ff9a4a', [[-9, -5, 2.4], [9, -5, 2.4]]); poly(g, [-3.5, -7, 3.5, -7, 0, -2.5]); put(g, '#ff8a1f', L, 1); } },
  hoshi: { slot: 'head', draw: (g) => { g.lineCap = 'round'; g.beginPath(); g.moveTo(-1, 1); g.lineTo(6, -10); line(g, L, 6); line(g, '#ffb43a', 2.4); star(g, 7, -18, 14); put(g, SUN); } },
  santa: { slot: 'head', draw: (g) => { g.beginPath(); g.moveTo(-16, 0); g.bezierCurveTo(-12, -24, 8, -28, 24, -10); g.lineTo(16, -8); g.bezierCurveTo(14, -12, 12, -6, 15, 0); g.closePath(); put(g, RED); g.beginPath(); g.roundRect(-19, -3, 37, 9, 4.5); put(g, '#fff', L, 2); ell(g, 24, -8, 6); put(g, '#fff', L, 2); } },
};
export const WEARS = Object.keys(ART);

/** All of it on one sheet, painted when it is first worn or looked at. */
export class Wardrobe {
  readonly atlas = new Atlas('wear');
  private readonly k: number;
  constructor(scale: number) {
    this.k = Math.min(3.2, scale * 1.9);
  }
  /** On friend `sp`, in the units of the cast, after its body. An unknown name wears nothing. */
  on(ctx: G, id: string, sp: number): void {
    const it = ART[id], a = ANCHOR[sp]!;
    if (!it) return;
    ctx.save();
    if (it.slot === 'head') { ctx.translate(a.head[0], a.head[1]); ctx.rotate(a.head[3]); ctx.scale(a.head[2], a.head[2]); }
    else if (it.slot === 'neck') ctx.translate(...a.neck);
    else ctx.translate(0, a.eye[1]);
    this.picture(ctx, id, it.slot === 'face' ? a.eye[0] : 0, false);
    ctx.restore();
  }
  /** By itself, its middle at (x, y), `k` as large as it is worn; `dark`: only its shape. */
  icon(ctx: G, id: string, x: number, y: number, k: number, dark = false): void {
    const it = ART[id];
    if (!it) return;
    ctx.save();
    ctx.translate(x, y); ctx.scale(k, k); ctx.translate(0, it.slot === 'head' ? 12 : it.slot === 'neck' ? -5 : 0);
    this.picture(ctx, id, it.slot === 'face' ? 13.5 : 0, dark);
    ctx.restore();
  }
  private picture(ctx: G, id: string, ex: number, dark: boolean): void {
    const it = ART[id]!;
    this.atlas.draw(ctx, id + ex + (dark ? '?' : ''), this.k, ROOM[it.slot], (g) => {
      it.draw(g, ex);
      if (dark) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#7a68b4'; g.fillRect(-60, -60, 120, 120); } // ctx.filter does nothing in WebKit
    }, true);
  }
}

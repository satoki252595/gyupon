/**
 * atlas: small pictures painted once in code and kept on shared pages, tightly cut. Pages stay
 * on the GPU (no `willReadFrequently`: that would upload them for every frame). When WebKit
 * empties a page, a probe pixel tells, and every picture is painted again when it is next used.
 */
import type { SelfHealing } from '../shell/repaint';

export interface Piece {
  img: HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Where to draw it, in the units it was painted in. */
  x: number;
  y: number;
  w: number;
  h: number;
}

type Paint = (g: CanvasRenderingContext2D) => void;
interface Box { x: number; y: number; w: number; h: number }

let scratch: CanvasRenderingContext2D | null = null;
let eye: CanvasRenderingContext2D | null = null;

/** Smallest box around what `paint` inks, inside `box`, in its units. */
export function measure(paint: Paint, box: Box): Box {
  const N = 160;
  scratch ??= Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('2d', { willReadFrequently: true })!;
  const g = scratch;
  const k = N / Math.max(box.w, box.h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, N, N);
  g.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
  g.save();
  paint(g);
  g.restore();
  const d = g.getImageData(0, 0, N, N).data;
  let x0 = N, y0 = N, x1 = -1, y1 = -1;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (d[(y * N + x) * 4 + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return { x: box.x, y: box.y, w: 1, h: 1 };
  const m = 1.5;
  return { x: box.x + (x0 - m) / k, y: box.y + (y0 - m) / k, w: (x1 - x0 + 1 + 2 * m) / k, h: (y1 - y0 + 1 + 2 * m) / k };
}

export class Atlas implements SelfHealing {
  readonly name: string;
  private readonly size: number;
  private pages: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; x: number; y: number; row: number }[] = [];
  private readonly map = new Map<string, Piece>();
  private readonly boxes = new Map<string, Box>();
  /** Goes up whenever everything has to be painted again. */
  epoch = 0;
  /** Pictures painted so far; tools watch that none is painted during a game. */
  painted = 0;

  constructor(name: string, size = 1024) {
    this.name = name;
    this.size = size;
  }

  /** Pages painted on since the last call. */
  private readonly wet = new Set<HTMLCanvasElement>();
  fresh(): HTMLCanvasElement[] {
    const out = [...this.wet];
    this.wet.clear();
    return out;
  }

  keys(): string[] {
    return [...this.map.keys()];
  }

  has(key: string): boolean {
    return this.map.has(key);
  }
  peek(key: string): Piece | undefined {
    return this.map.get(key);
  }

  /**
   * `scale`: device px per unit. The picture is painted on the first call. `exact`: `box` fits
   * already; otherwise it is measured, which reads pixels back and is slow: only while loading.
   */
  get(key: string, scale: number, box: Box, paint: Paint, exact = false): Piece {
    const had = this.map.get(key);
    if (had) return had;
    this.painted++;
    let b = exact ? box : this.boxes.get(key);
    if (!b) this.boxes.set(key, (b = measure(paint, box)));
    const w = Math.min(this.size - 4, Math.ceil(b.w * scale) + 2);
    const h = Math.min(this.size - 4, Math.ceil(b.h * scale) + 2);
    const p = this.room(w, h);
    const { g } = p;
    this.wet.add(p.c);
    g.save();
    g.beginPath();
    g.rect(p.x, p.y, w, h);
    g.clip();
    g.translate(p.x + 1, p.y + 1);
    g.scale(scale, scale);
    g.translate(-b.x, -b.y);
    paint(g);
    g.restore();
    const piece: Piece = { img: p.c, sx: p.x, sy: p.y, sw: w, sh: h, x: b.x - 1 / scale, y: b.y - 1 / scale, w: w / scale, h: h / scale };
    p.x += w + 2;
    p.row = Math.max(p.row, h + 2);
    this.map.set(key, piece);
    return piece;
  }

  draw(ctx: CanvasRenderingContext2D, key: string, scale: number, box: Box, paint: Paint, exact = false): void {
    const p = this.map.get(key) ?? this.get(key, scale, box, paint, exact);
    ctx.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, p.x, p.y, p.w, p.h);
  }

  /** Bytes of the pages. */
  get bytes(): number {
    return this.pages.length * this.size * this.size * 4;
  }

  clear(): void {
    this.epoch++;
    this.map.clear();
    this.wet.clear();
    for (const p of this.pages) p.c.width = p.c.height = 0;
    this.pages = [];
  }

  lost(): boolean {
    return this.pages.some((p) => isEmpty(p.c));
  }

  heal(): void {
    this.clear();
  }

  blank(): void {
    if (!this.pages.length) this.page();
    for (const { c, g } of this.pages) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
    }
  }

  private page(): (typeof this.pages)[number] {
    const c = document.createElement('canvas');
    c.width = c.height = this.size;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; // the probe
    g.fillRect(0, 0, 2, 2);
    const p = { c, g, x: 4, y: 4, row: 0 };
    this.pages.push(p);
    return p;
  }

  private room(w: number, h: number): (typeof this.pages)[number] {
    let p = this.pages.at(-1) ?? this.page();
    if (p.x + w > this.size) {
      p.x = 4;
      p.y += p.row;
      p.row = 0;
    }
    if (p.y + h > this.size) p = this.page();
    return p;
  }
}

/** Is the pixel in the corner gone? Looks through a 1x1 canvas, so the texture stays on the GPU. */
export function isEmpty(c: HTMLCanvasElement): boolean {
  eye ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  try {
    eye.clearRect(0, 0, 1, 1);
    eye.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1);
    return eye.getImageData(0, 0, 1, 1).data[3] === 0;
  } catch {
    return false;
  }
}

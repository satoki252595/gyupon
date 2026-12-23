/**
 * demo sim: 60 round things bouncing in a field 360 units wide. It is NOT the game, only
 * something that moves by the rules a sim has to follow here: plain data, fixed ticks, commands
 * in, events out, all chance from the seeded generator.
 */
import { rngInt, rngNext, rngRange, rngState, type RngState } from './rng.ts';

export const FIELD_W = 360;
export const COUNT = 60;
const DT = 1 / 60;

export interface Ball {
  x: number;
  y: number;
  /** Position one tick ago, for interpolated drawing. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  kind: number;
  /** 1 right after a hit, falling to 0: drawn as squash. */
  squash: number;
}

export type Command =
  /** A tap: the ball under the finger pops up into the air. */
  | { t: 'tap'; x: number; y: number }
  /** The finger moved from (x0,y0) to (x,y): balls it touches are pushed along. */
  | { t: 'push'; x0: number; y0: number; x: number; y: number }
  /** The visible field changed its height. */
  | { t: 'size'; h: number };

export type Event =
  | { t: 'pop'; x: number; y: number; chain: number; kind: number }
  | { t: 'bump'; x: number; y: number; speed: number }
  | { t: 'push'; x: number; y: number };

export interface DemoState {
  seed: number;
  stage: number;
  tick: number;
  h: number;
  rng: RngState;
  balls: Ball[];
  pops: number;
  chain: number;
  /** Ticks left in which the next pop still belongs to the chain. */
  chainLeft: number;
  /** 0..1, rises with every pop and cools down; the demo's music follows it. */
  heat: number;
  events: Event[];
}

export function createDemo(seed: number, stage = 1, h = 640): DemoState {
  const rng = rngState(seed * 31 + stage);
  const balls: Ball[] = [];
  for (let i = 0; i < COUNT; i++) {
    const r = rngRange(rng, 13, 19);
    const x = rngRange(rng, r, FIELD_W - r);
    const y = rngRange(rng, h * 0.2, h - r);
    const a = rngRange(rng, 0, Math.PI * 2);
    const v = rngRange(rng, 40, 90) * (1 + 0.1 * (stage - 1));
    balls.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, kind: rngInt(rng, 6), squash: 0 });
  }
  return { seed, stage, tick: 0, h, rng, balls, pops: 0, chain: 0, chainLeft: 0, heat: 0, events: [] };
}

export function step(s: DemoState, cmds: readonly Command[] = []): void {
  s.events = [];
  s.tick++;
  for (const b of s.balls) {
    b.px = b.x;
    b.py = b.y;
  }
  for (const c of cmds) apply(s, c);
  if (s.chainLeft > 0 && --s.chainLeft === 0) s.chain = 0;
  s.heat = Math.max(0, s.heat - 0.12 * DT);

  for (const b of s.balls) {
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    b.squash = Math.max(0, b.squash - 5 * DT);
    const v = Math.hypot(b.vx, b.vy);
    if (v > 95) {
      const k = Math.pow(0.35, DT);
      b.vx *= k;
      b.vy *= k;
    }
    if (b.x < b.r || b.x > FIELD_W - b.r) {
      b.x = b.x < b.r ? b.r : FIELD_W - b.r;
      b.vx = -b.vx;
      if (v > 200) s.events.push({ t: 'bump', x: b.x, y: b.y, speed: v });
    }
    if (b.y < b.r || b.y > s.h - b.r) {
      b.y = b.y < b.r ? b.r : s.h - b.r;
      b.vy = -b.vy;
      if (v > 200) s.events.push({ t: 'bump', x: b.x, y: b.y, speed: v });
    }
  }
  // equal masses, softly pushed apart
  for (let i = 0; i < s.balls.length; i++) {
    const a = s.balls[i]!;
    for (let j = i + 1; j < s.balls.length; j++) {
      const b = s.balls[j]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      a.vx += rel * nx;
      a.vy += rel * ny;
      b.vx -= rel * nx;
      b.vy -= rel * ny;
      if (rel < -150) {
        a.squash = b.squash = 1;
        s.events.push({ t: 'bump', x: a.x + nx * a.r, y: a.y + ny * a.r, speed: -rel });
      }
    }
  }
}

function apply(s: DemoState, c: Command): void {
  if (c.t === 'size') {
    s.h = Math.max(200, c.h);
    return;
  }
  if (c.t === 'tap') {
    let hit: Ball | null = null;
    let best = 26; // a finger is wider than a ball
    for (const b of s.balls) {
      const d = Math.hypot(b.x - c.x, b.y - c.y) - b.r * 0.5;
      if (d < best) {
        best = d;
        hit = b;
      }
    }
    if (!hit) return;
    s.pops++;
    s.events.push({ t: 'pop', x: hit.x, y: hit.y, chain: s.chain, kind: hit.kind });
    s.chain++;
    s.chainLeft = 75;
    s.heat = Math.min(1, s.heat + 0.14);
    hit.squash = 1;
    hit.vx = rngRange(s.rng, -160, 160);
    hit.vy = -rngRange(s.rng, 380, 520);
    hit.kind = (hit.kind + 1 + Math.floor(rngNext(s.rng) * 5)) % 6;
    return;
  }
  const dx = c.x - c.x0;
  const dy = c.y - c.y0;
  const len2 = dx * dx + dy * dy;
  if (len2 < 0.01) return;
  for (const b of s.balls) {
    const u = Math.max(0, Math.min(1, ((b.x - c.x0) * dx + (b.y - c.y0) * dy) / len2));
    if (Math.hypot(b.x - c.x0 - u * dx, b.y - c.y0 - u * dy) > b.r + 8) continue;
    b.vx += dx * 3;
    b.vy += dy * 3;
    const v = Math.hypot(b.vx, b.vy);
    if (v > 420) {
      b.vx *= 420 / v;
      b.vy *= 420 / v;
    }
    s.events.push({ t: 'push', x: b.x, y: b.y });
  }
}

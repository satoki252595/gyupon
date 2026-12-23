/**
 * Demo scene: a finger trail, 60 bouncing sprites and up to 300 particles in the WebGL2 sprite
 * batch. It shows how the shell, a sim, the sound and the batch fit together. The real game
 * replaces src/demo/ and src/sim/demo.ts; nothing else depends on them.
 */
import manifest from '../audio/manifest.json';
import { SpriteBatch, type Frame, type Texture } from '../gfx/batch';
import { bootGame, GAME, mulberry32, type App, type AudioManifest, type FrameInfo, type Game, type GameRect, type PointerHandlers } from '../shell';
import { createDemo, FIELD_W, step, type Command, type DemoState } from '../sim/demo';
import * as art from './art';

interface SaveData {
  runs: number;
  bestChain: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  /** Seconds left of `life`. */
  left: number;
  life: number;
  color: readonly [number, number, number];
  frame: Frame;
  gravity: number;
}

const PARTICLES = 300;
const COLORS: (readonly [number, number, number])[] = [
  [1, 0.42, 0.37],
  [1, 0.83, 0.36],
  [1, 0.95, 0.87],
  [0.44, 0.84, 1],
  [1, 0.62, 0.8],
  [0.61, 0.89, 0.42],
];

class Demo implements Game {
  private readonly app: App<SaveData>;
  private readonly batch: SpriteBatch;
  private readonly atlas: Texture;
  private readonly night: Texture;
  private sim: DemoState;
  private queue: Command[] = [];
  /** Field units to CSS px. */
  private scale = 1;
  private viewH = 640;
  // drawing only: chance here is not part of the sim
  private rnd = mulberry32(5);
  private readonly parts: Particle[] = [];
  private trail: { x: number; y: number; age: number }[] = [];
  private finger: { x: number; y: number } | null = null;
  private fever = false;
  private shake = 0;

  constructor(app: App<SaveData>) {
    this.app = app;
    this.batch = new SpriteBatch(app.viewport.canvas);
    const atlas = app.repaints.paintedCanvas('atlas', art.ATLAS.w, art.ATLAS.h, art.paintAtlas, art.PROBE, () => this.batch.upload(this.atlas));
    const night = app.repaints.paintedCanvas('night', art.BG.w, art.BG.h, art.paintNight, [4, 4], () => this.batch.upload(this.night));
    this.atlas = this.batch.texture(atlas);
    this.night = this.batch.texture(night);
    this.sim = createDemo(1);
  }

  // ---- Game: runs, commands, state

  start(seed: number, stage: number): void {
    this.sim = createDemo(seed, stage, this.viewH);
    this.queue = [];
    this.parts.length = 0;
    this.rnd = mulberry32(5);
    this.shake = 0;
    this.trail = [];
    this.fever = false;
    this.app.audio.music.setIntensity(0);
  }
  seed = (): number => this.sim.seed;
  stage = (): number => this.sim.stage;

  state(): unknown {
    const { balls, tick, pops, chain, heat, h } = this.sim;
    return { tick, pops, chain, heat, h, balls: balls.map(({ x, y, kind }) => ({ x, y, kind })), particles: this.parts.length, trail: this.trail.length, held: !!this.finger, batch: { ...this.batch.stats }, runs: this.app.save.data.runs };
  }

  act(cmd: unknown): unknown {
    this.queue.push(cmd as Command);
    return true;
  }

  onStart(): void {
    this.app.save.data.runs++;
    this.app.save.write();
    this.start(Date.now() % 100000, 1); // outside the sim the clock may be used
  }

  onPause(): void {
    this.finger = null;
  }

  // ---- input: points in, commands out

  private toField(p: { x: number; y: number }): { x: number; y: number } {
    return { x: p.x / this.scale, y: p.y / this.scale };
  }

  readonly pointer: PointerHandlers = {
    tap: (p) => {
      this.act({ t: 'tap', ...this.toField(p) });
      this.app.audio.sfx.play('tap');
    },
    dragStart: (p, start) => {
      this.finger = this.toField(start);
      this.drag(p);
      this.app.bullet.begin(performance.now());
      this.app.audio.sfx.play('squeeze');
    },
    dragMove: (p) => this.drag(p),
    dragEnd: () => {
      if (this.trail.length > 6) {
        this.app.loop.hitStop(60);
        this.app.audio.sfx.play('launch');
        this.shake = 1;
      }
      this.letGo();
    },
    cancel: () => this.letGo(),
  };

  private drag(p: { x: number; y: number }): void {
    const q = this.toField(p);
    const f = this.finger ?? q;
    this.act({ t: 'push', x0: f.x, y0: f.y, x: q.x, y: q.y });
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - f.x, q.y - f.y) / 5));
    for (let i = 1; i <= n; i++) this.trail.push({ x: f.x + ((q.x - f.x) * i) / n, y: f.y + ((q.y - f.y) * i) / n, age: 0 });
    if (this.trail.length > 200) this.trail.splice(0, this.trail.length - 200);
    this.finger = q;
  }

  private letGo(): void {
    this.finger = null;
    this.app.bullet.end(performance.now());
  }

  // ---- one tick: the sim, then sound and sparks from its events

  update(): void {
    const { audio, save } = this.app;
    const cmds = this.queue;
    this.queue = [];
    step(this.sim, cmds);
    this.moveParticles(1 / 60);
    for (const e of this.sim.events) {
      if (e.t === 'pop') {
        audio.sfx.play('pop', { step: e.chain, pan: (e.x / FIELD_W) * 1.2 - 0.6 });
        this.burst(e.x, e.y, 26, COLORS[e.kind]!);
        if (e.chain + 1 > save.data.bestChain) save.data.bestChain = e.chain + 1;
      } else if (e.t === 'bump') {
        audio.sfx.play('bounce', { gain: Math.min(1, e.speed / 400), rate: 0.94 + 0.12 * this.rnd(), pan: (e.x / FIELD_W) * 1.2 - 0.6 });
        if (e.speed > 300) this.burst(e.x, e.y, 3, [1, 1, 1]);
      }
    }
    const fever = this.sim.heat > (this.fever ? 0.15 : 0.7);
    if (fever !== this.fever) {
      this.fever = fever;
      audio.music.setIntensity(fever ? 1 : 0, fever ? {} : { fadeS: 2 });
      if (fever) {
        audio.sfx.play('fever');
        this.burst(FIELD_W / 2, this.sim.h * 0.4, 90, [1, 0.83, 0.36]);
      }
    }
  }

  private burst(x: number, y: number, n: number, color: readonly [number, number, number]): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * Math.PI * 2;
      const v = 60 + 260 * this.rnd();
      const life = 0.5 + 0.6 * this.rnd();
      this.spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, rot: a, spin: 8 * (this.rnd() - 0.5), size: 8 + 14 * this.rnd(), left: life, life, color: i % 3 ? color : [1, 1, 1], frame: i % 2 ? art.star : art.dot, gravity: 520 });
    }
  }

  private spawn(p: Particle): void {
    if (this.parts.length >= PARTICLES) this.parts.shift();
    this.parts.push(p);
  }

  // ---- drawing

  resize(rect: GameRect): void {
    this.scale = rect.width / FIELD_W;
    this.viewH = rect.height / this.scale;
    this.act({ t: 'size', h: this.viewH });
    if (!this.app.started) this.sim.h = this.viewH;
  }

  restoreGl(): void {
    this.batch.restore();
  }

  render(alpha: number, info: FrameInfo): void {
    const b = this.batch;
    const t = info.visualTime;
    const h = this.viewH;
    this.shake = Math.max(0, this.shake - info.frameMs / 160);
    const sx = Math.sin(t * 90) * 4 * this.shake;

    b.begin(FIELD_W, h);
    const cover = Math.max(FIELD_W / art.BG.w, h / art.BG.h) * 1.03;
    b.sprite(this.night, { x: 0, y: 0, ...art.BG }, FIELD_W / 2 + sx * 0.5, h / 2, art.BG.w * cover, art.BG.h * cover);
    for (let i = 0; i < 5; i++) {
      const x = 36 + i * 72;
      const y = h * 0.13 + Math.sin(i * 1.3) * 10;
      const swing = Math.sin(t * 1.4 + i) * 0.06;
      b.sprite(this.atlas, art.lantern, x, y, 42, 57, swing);
    }
    b.add = true;
    for (let i = 0; i < 5; i++) b.sprite(this.atlas, art.glow, 36 + i * 72, h * 0.13 + Math.sin(i * 1.3) * 10, 130, 130, 0, 1, 0.6, 0.25, (this.fever ? 0.6 : 0.32) + 0.05 * Math.sin(t * 5 + i * 2));
    b.add = false;

    for (const o of this.sim.balls) b.sprite(this.atlas, art.dot, o.x + sx, o.y + o.r * 0.95, o.r * 2, o.r * 0.7, 0, 0.08, 0.03, 0.15, 0.4);
    this.sim.balls.forEach((o, i) => {
      const x = o.px + (o.x - o.px) * alpha + sx;
      const y = o.py + (o.y - o.py) * alpha;
      const k = 0.28 * o.squash * Math.sin(o.squash * 9) + 0.03 * Math.sin(t * 5 + i);
      b.sprite(this.atlas, art.faces[o.kind]!, x, y, o.r * 2.3 * (1 + k), o.r * 2.3 * (1 - k), o.vx * 0.0012);
    });

    b.add = true;
    for (const [i, p] of this.trail.entries()) {
      const a = 1 - p.age;
      const s = 10 + 22 * a;
      b.sprite(this.atlas, art.glow, p.x, p.y, s * 1.8, s * 1.8, 0, 1, 0.55 + 0.3 * Math.sin(i * 0.15), 0.25, 0.4 * a);
      if (i % 5 === 0) b.sprite(this.atlas, art.star, p.x, p.y, 13 * a, 13 * a, t * 3 + i, 1, 0.95, 0.7, a);
    }
    for (const p of this.parts) {
      const a = Math.min(1, (p.left / p.life) * 1.6);
      b.sprite(this.atlas, p.frame, p.x + (p.vx * alpha) / 60, p.y + (p.vy * alpha) / 60, p.size * a, p.size * a, p.rot, p.color[0], p.color[1], p.color[2], a);
    }
    b.end();
  }

  /** In ticks, so that __dbg.step() moves them too; drawing fills in between the ticks. */
  private moveParticles(dt: number): void {
    // drifting petals keep the pool busy: the demo always shows close to 300
    const t = this.sim.tick * dt;
    while (this.parts.length < PARTICLES - 40) {
      const life = 3 + 5 * this.rnd();
      this.spawn({ x: this.rnd() * FIELD_W, y: this.rnd() * this.viewH, vx: -14 + 20 * this.rnd(), vy: 14 + 22 * this.rnd(), rot: this.rnd() * 6, spin: 1.5, size: 4 + 6 * this.rnd(), left: life, life, color: [1, 0.55, 0.7], frame: art.petal, gravity: 0 });
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]!;
      p.left -= dt;
      if (p.left <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += (p.vx + (p.gravity ? 0 : 12 * Math.sin(t + i))) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    for (const p of this.trail) p.age += dt * (this.finger ? 1.2 : 3);
    this.trail = this.trail.filter((p) => p.age < 1);
  }
}

document.title = GAME.title;
bootGame<SaveData>({
  audio: manifest as unknown as AudioManifest,
  track: 'festival',
  save: { version: 1, defaults: () => ({ runs: 0, bestChain: 0 }) },
  create: (app) => new Demo(app),
});

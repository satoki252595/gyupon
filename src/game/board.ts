/**
 * board: the pieces of a night stage on the plaza, alive: they breathe, take a blow, come and go.
 * Drawn in two layers: what lies on the ground (openings, the house of the shrine) under the herd,
 * and what stands there over the shade of a drawn loop, because it is what the player aims at.
 */
import { CAST } from '../art/cast';
import { heartPath } from '../art/effects';
import { BOSS_ART } from '../art/pieces';
import type { Forecast } from '../sim/forecast';
import { PIECE, type Ev, type Prop, type State } from '../sim/rules';
import type { Art } from './view';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const POST = 46;

/** Events of the rules and the kind of piece they happen to. */
const WHO: Record<string, Prop['t']> = { balloon: 'balloon', drum: 'drum', gate: 'gate', gateNo: 'gate', lantern: 'lantern', lanternNo: 'lantern', stir: 'sleeper', wake: 'sleeper', push: 'mikoshi', bossHit: 'boss', bossNo: 'boss' };

export class Board {
  /** Seconds since the last blow, by piece; and whether it did any good. */
  private readonly blows = new Map<number, { t: number; ok: boolean; dx: number; dy: number }>();
  private readonly seen = new Map<number, { x: number; y: number; since: number }>();
  /** Where the shrine is drawn: it slides after the one in the rules. */
  private readonly slide = new Map<number, { x: number; y: number }>();
  /** The boss goes down: seconds, or -1. */
  fell = -1;

  react(s: State, e: Ev): void {
    const kind = WHO[e.t];
    if (!kind) return;
    let best: Prop | null = null, d = 1e9;
    for (const p of s.props) if (p.t === kind) { const q = Math.hypot(p.x - e.x, p.y - e.y); if (q < d) { d = q; best = p; } }
    if (!best) return;
    const m = Math.hypot(best.x - e.x, best.y - e.y) || 1;
    this.blows.set(best.id, { t: 0, ok: !e.t.endsWith('No'), dx: (best.x - e.x) / m, dy: (best.y - e.y) / m });
  }

  update(s: State, dt: number): void {
    for (const b of this.blows.values()) b.t += dt;
    if (this.fell >= 0) this.fell += dt;
    for (const p of s.props) {
      if (p.off > 0) { this.seen.delete(p.id); continue; }
      const was = this.seen.get(p.id);
      if (!was) this.seen.set(p.id, { x: p.x, y: p.y, since: s.t > 0.1 ? 0 : 9 });
      else was.since += dt;
      if (p.t !== 'mikoshi' && p.t !== 'boss' && p.t !== 'shrine') continue;
      const q = this.slide.get(p.id), k = 1 - Math.pow(p.t === 'shrine' ? 0.01 : 0.0004, dt);
      if (!q) this.slide.set(p.id, { x: p.x, y: p.y }); else { q.x += (p.x - q.x) * k; q.y += (p.y - q.y) * k; }
    }
  }

  private at(p: Prop): { x: number; y: number } {
    return this.slide.get(p.id) ?? p;
  }
  private blow(p: Prop): number {
    return this.blows.get(p.id)?.t ?? 9;
  }

  /** Under the herd. */
  ground(ctx: Ctx, a: Art, s: State, t: number): void {
    for (const p of s.props) {
      if (p.t === 'shrine') this.home(ctx, a, p, t);
      else if (p.t === 'gate') this.line(ctx, a, p, t);
    }
  }
  /** Over the herd and the shade. `fc`: the shot under the finger. */
  stand(ctx: Ctx, a: Art, s: State, t: number, fc: Forecast | null, c: number): void {
    const up = s.props.filter((p) => p.t !== 'shrine').sort((p, q) => p.y - q.y);
    for (const p of up) {
      if (p.t === 'gate') this.gate(ctx, a, p, t);
      else if (!(p.off > 0)) this.piece(ctx, a, s, p, t, !!fc?.marks.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < 6), c);
    }
  }

  // ------------------------------------------------------------ the shrine and its house
  private home(ctx: Ctx, a: Art, p: Prop, t: number): void {
    const { x, y } = this.at(p), r = PIECE.shrine.r;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7 + Math.sin(t * 3) * 0.12; ctx.drawImage(a.fx.glows[1]!, x - r * 1.5, y - r * 1.5, r * 3, r * 3); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    for (const [w, col] of [[8, 'rgba(58,18,56,.7)'], [4.5, '#ffd23f']] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU + t * 0.25; ctx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); ctx.arc(x, y, r, q, q + 0.27); }
      ctx.stroke();
    }
    a.pieces.draw(ctx, 'home', x, y - 4, 1.15);
  }

  // ------------------------------------------------------------ the gate
  private ends(p: Prop): [number, number, number, number] {
    const r = PIECE.gate.r + 4, ux = Math.cos(p.a) * r, uy = Math.sin(p.a) * r;
    return [p.x - ux, p.y - uy, p.x + ux, p.y + uy];
  }
  private line(ctx: Ctx, a: Art, p: Prop, t: number): void {
    const [x0, y0, x1, y1] = this.ends(p), col = p.c < 0 ? '#ffe27a' : CAST[p.c]!.b, hot = Math.max(0, 1 - this.blow(p) / 0.5);
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 4) + hot * 0.5; ctx.strokeStyle = col; ctx.lineWidth = 20 + hot * 20;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    void a;
  }
  private gate(ctx: Ctx, a: Art, p: Prop, t: number): void {
    const [x0, y0, x1, y1] = this.ends(p), b = this.blow(p), hit = this.blows.get(p.id)?.ok ?? false;
    const bow = hit && b < 0.4 ? Math.sin((b / 0.4) * Math.PI) * 5 : 0;
    const first = y0 <= y1;
    const ps: [number, number][] = first ? [[x0, y0], [x1, y1]] : [[x1, y1], [x0, y0]];
    const beam = (): void => {
      ctx.lineCap = 'round';
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - POST - 5 + bow;
      for (const [w, col] of [[14, '#3a1238'], [8.5, p.c < 0 ? '#ffcf3d' : CAST[p.c]!.b], [2.4, 'rgba(255,255,255,.65)']] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0 - POST); ctx.quadraticCurveTo(mx, my + (w < 3 ? -2 : 0), x1, y1 - POST); ctx.stroke();
      }
      // the plaque: a face when only one friend may pass, else the reward
      const py = (y0 + y1) / 2 - POST - 2 + bow;
      ctx.fillStyle = p.c < 0 ? '#5b2a7a' : '#fff'; ctx.strokeStyle = '#3a1238'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(mx, py, 14.5, 0, TAU); ctx.fill(); ctx.stroke();
      if (p.c < 0) a.text.draw(ctx, '×2', mx, py, 22, { style: 'gold', maxW: 25 });
      else a.cast.draw(ctx, p.c, 'idle', mx, py, 10, t);
    };
    const flat = Math.abs(y1 - y0) < 30;
    ps.forEach(([x, y], i) => {
      a.pieces.draw(ctx, 'post', x, y);
      if (i === (flat ? 1 : 0)) beam();
      a.pieces.draw(ctx, `tag-${p.c}`, x + (x < p.x || (x === p.x && i === 0) ? -1 : 1) * 7, y - POST + 15, 0.85, Math.sin(t * 3 + i) * 0.14 + bow * 0.05);
    });
  }

  // ------------------------------------------------------------ what stands there
  private piece(ctx: Ctx, a: Art, s: State, p: Prop, t: number, aimed: boolean, c: number): void {
    const { pieces, cast, fx } = a;
    const { x, y } = this.at(p), b = this.blows.get(p.id), bt = b?.t ?? 9;
    const born = clamp((this.seen.get(p.id)?.since ?? 9) * 4, 0.02, 1), grow = born < 1 ? born * (2 - born) + Math.sin(born * Math.PI) * 0.3 : 1;
    const punch = bt < 0.3 ? Math.sin((bt / 0.3) * Math.PI) : 0, breath = Math.sin(t * 2.6 + p.phase) * 0.025;
    const sh = (w: number, dy: number): void => { ctx.fillStyle = 'rgba(20,4,40,.36)'; ctx.beginPath(); ctx.ellipse(x, y + dy, w * grow, w * 0.28, 0, 0, TAU); ctx.fill(); };
    const halo = (g: number, r: number, al = 0.6): void => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(fx.glows[g]!, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
    switch (p.t) {
      case 'balloon': {
        sh(15, 22); halo(1, 40, 0.4);
        const shy = aimed ? Math.sin(t * 50) * 1.6 : 0;
        pieces.draw(ctx, aimed ? 'balloon-scared' : 'balloon', x + shy, y + Math.sin(t * 2.2 + p.phase) * 2, grow * (aimed ? 1.08 : 1), Math.sin(t * 1.8 + p.phase) * 0.08);
        break;
      }
      case 'drum': {
        if (p.sway) for (const q of [-0.35, -0.18]) { ctx.globalAlpha = 0.16; pieces.draw(ctx, 'drum', x + Math.cos(s.t * 0.8 + p.phase) * q * 40, y); ctx.globalAlpha = 1; }
        sh(24, 29);
        pieces.draw(ctx, bt < 0.45 ? 'drum-hit' : 'drum', x, y, 1.04, Math.sin(t * 2 + p.phase) * 0.05, 1 + punch * 0.25 + breath, 1 - punch * 0.2 - breath);
        break;
      }
      case 'sleeper': {
        sh(30, 24); halo(p.c, 46, 0.5);
        pieces.draw(ctx, 'cushion', x, y + 14, 0.95 * grow);
        const half = p.hp < 2, sq = 1 + breath * 2 + punch * 0.18;
        cast.draw(ctx, p.c, half ? 'dizzy' : 'blink', x, y, 21 * grow, t, { sx: sq, sy: 2 - sq, phase: p.phase });
        pieces.draw(ctx, 'nightcap', x + (half ? 6 : 1), y - (p.c === 3 ? 24 : 21) - (half ? 5 : 0), 0.8 * grow, half ? 0.35 : -0.06 + breath * 2);
        if (!half) { const u = (t * 0.5 + p.phase) % 1; ctx.globalAlpha = Math.sin(u * Math.PI); pieces.draw(ctx, 'zzz', x + 25 + u * 5, y - 24 - u * 12, 0.62 + u * 0.2); ctx.globalAlpha = 1; }
        for (let i = 0; i < 2; i++) { ctx.fillStyle = i < p.hp ? '#ffe23f' : 'rgba(255,255,255,.25)'; ctx.strokeStyle = '#3a1238'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x - 5.5 + i * 11, y + 30, 4, 0, TAU); ctx.fill(); ctx.stroke(); }
        break;
      }
      case 'lantern': {
        const on = aimed && c === p.c, no = b && !b.ok && bt < 0.4 ? Math.sin(bt * 50) * 3 : 0;
        sh(15, 25); halo(p.c, on ? 62 : 38, on ? 0.95 : 0.4);
        pieces.draw(ctx, `${on ? 'lit' : 'lamp'}-${p.c}`, x + no, y, grow * (on ? 1.1 : 1), Math.sin(t * 1.9 + p.phase) * 0.07);
        cast.draw(ctx, p.c, on ? 'fly' : 'idle', x + no, y + 1, 9.5 * grow, t, { phase: p.phase });
        break;
      }
      case 'mikoshi': {
        const hop = bt < 0.6 ? Math.abs(Math.sin(bt * 13)) * 12 * (1 - bt / 0.6) : Math.abs(Math.sin(t * 2.6)) * 2.5;
        sh(38, 30); halo(1, 66, 0.55);
        // two carriers under the poles
        for (const q of [-1, 1]) cast.draw(ctx, q < 0 ? 1 : 2, bt < 0.6 ? 'fly' : 'idle', x + q * 34, y + 25, 9.5, t, { phase: q });
        pieces.draw(ctx, 'mikoshi', x, y - hop, 1, Math.sin(t * 2.6) * 0.03 + punch * 0.1);
        pieces.draw(ctx, 'bird', x, y - hop - 41 - (bt < 0.8 ? Math.abs(Math.sin(bt * 20)) * 8 : 0), 0.9, Math.sin(t * 3) * 0.08);
        break;
      }
      case 'boss': this.boss(ctx, a, s, p, x, y, t, { bt, ok: b?.ok ?? true, punch, breath, aimed, c }); break;
    }
  }

  private boss(ctx: Ctx, a: Art, s: State, p: Prop, x: number, y: number, t: number, o: { bt: number; ok: boolean; punch: number; breath: number; aimed: boolean; c: number }): void {
    const { pieces, cast, fx } = a;
    const need = p.need ?? 'colour', art = BOSS_ART[need as keyof typeof BOSS_ART], goal = s.cfg.goal!.n, left = Math.max(0, goal - s.prog.boss), down = left === 0;
    const hurt = o.ok ? o.punch : 0, no = !o.ok && o.bt < 0.45 ? Math.sin(o.bt * 45) * 4 : 0;
    const float = need === 'colour' ? 0 : Math.sin(t * 2.2) * 4, rock = need === 'colour' ? Math.sin(t * 1.9) * 0.1 : Math.sin(t * 1.6) * 0.04;
    ctx.fillStyle = 'rgba(20,4,40,.4)'; ctx.beginPath(); ctx.ellipse(x, y + 42, 38 - float, 10, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(fx.glows[need === 'colour' ? p.c : 4]!, x - 88, y - 88, 176, 176); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const look = down ? `${art}-win` : art === 'ghost' && !o.ok && o.bt < 0.9 ? 'ghost-nya' : art;
    pieces.draw(ctx, look, x + no, y - float, 1, rock + hurt * 0.25, 1 + hurt * 0.2 + o.breath, 1 - hurt * 0.18 - o.breath);
    if (need === 'colour') {
      ctx.save(); ctx.translate(x + no, y); ctx.rotate(rock + hurt * 0.25);
      const u = o.ok && o.bt < 0.35 ? Math.abs(Math.cos((o.bt / 0.35) * Math.PI)) : 1; // the window turns over
      ctx.fillStyle = CAST[p.c]!.b; ctx.beginPath(); ctx.ellipse(0, 22, 14.5 * Math.max(0.1, u), 14.5, 0, 0, TAU); ctx.fill();
      cast.draw(ctx, p.c, down ? 'fly' : 'idle', 0, 22, 11, t, { sx: Math.max(0.1, u) });
      // one eye is painted in at half, as on a real one
      if (!down && left <= goal / 2) { ctx.fillStyle = '#2b0d28'; ctx.beginPath(); ctx.arc(-13, -15, 5, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (down) return;
    // how much is left, and what it takes
    const w = goal * 11, py = y - 62 - float, hy = py < 112 ? y + 58 : py;
    ctx.fillStyle = 'rgba(28,8,56,.85)'; ctx.beginPath(); ctx.roundRect(x - w / 2 - 5, hy - 8, w + 10, 16, 8); ctx.fill();
    for (let i = 0; i < goal; i++) { ctx.fillStyle = i < left ? '#ff7cc4' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(x - w / 2 + 5.5 + i * 11, hy, 4.2, 0, TAU); ctx.fill(); }
    const bx = x + (x < 188 ? 1 : -1) * 53, by = y - 28 - float;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#5b2a7a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.fill(); ctx.stroke();
    need === 'colour' ? cast.draw(ctx, p.c, 'fly', bx, by, 11, t) : needSign(ctx, need, bx, by);
  }

  /** The piece at the place where the shown shot would leave it. */
  ghost(ctx: Ctx, a: Art, s: State, fc: Forecast, t: number): void {
    if (!fc.carried) return;
    const m = s.props.find((p) => p.t === 'mikoshi'), h = s.props.find((p) => p.t === 'shrine');
    if (!m) return;
    const [x, y] = fc.carried, there = h && Math.hypot(x - h.x, y - h.y) < PIECE.shrine.r;
    ctx.setLineDash([3, 10]); ctx.lineCap = 'round'; ctx.lineDashOffset = -t * 40; ctx.strokeStyle = there ? '#ffe23f' : '#fff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.55 + Math.sin(t * 9) * 0.12;
    a.pieces.draw(ctx, 'mikoshi', x, y, there ? 1.06 : 1);
    ctx.globalAlpha = 1;
    if (there && h) { ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(h.x, h.y, PIECE.shrine.r + 4 + Math.sin(t * 10) * 3, 0, TAU); ctx.stroke(); }
  }
}

/** ✕, ○, a bent arrow, a heart: signs that need no words. */
export function sign(ctx: Ctx, what: 'no' | 'yes' | 'bend' | 'heart', x: number, y: number, r: number): void {
  ctx.lineCap = ctx.lineJoin = 'round';
  const line = (w: number, c: string): void => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
  if (what === 'heart') { ctx.beginPath(); heartPath(ctx, x, y, r); line(r * 0.5, '#5a0f2c'); ctx.fillStyle = '#ff5c9c'; ctx.fill(); return; }
  ctx.beginPath();
  if (what === 'yes') ctx.arc(x, y, r * 0.85, 0, TAU);
  else if (what === 'no') { const q = r * 0.62; ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); }
  else { ctx.moveTo(x - r * 0.75, y + r * 0.7); ctx.lineTo(x + r * 0.3, y - 1); ctx.lineTo(x - r * 0.45, y - r * 0.75); ctx.moveTo(x - r * 0.5, y - r * 0.2); ctx.lineTo(x - r * 0.45, y - r * 0.75); ctx.lineTo(x + r * 0.12, y - r * 0.75); }
  line(r * 0.72, '#3a1238');
  line(r * 0.36, what === 'yes' ? '#ffe23f' : what === 'no' ? '#c9c2dc' : '#4ab8ff');
}
export function needSign(ctx: Ctx, need: string, x: number, y: number): void {
  if (need === 'bounce') { ctx.fillStyle = '#5b2a7a'; ctx.fillRect(x + 7, y - 9, 4, 18); sign(ctx, 'bend', x - 1, y, 10); } else sign(ctx, 'heart', x, y + 1, 9);
}

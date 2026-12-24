/**
 * share: 「みせる」, the picture of a festival to show to somebody. No name of a person and no address
 * stands on it, and it goes nowhere by itself: the share sheet of the phone opens, and the player
 * decides. It is painted in small steps while the result is looked at, so that the tap can hand it
 * over at once: Safari refuses a share that had to wait for something.
 */
import { GAME } from '../shell';
import { justPainted } from '../shell/repaint';
import type { Art } from './view';

type Ctx = CanvasRenderingContext2D;
const W = 1080, H = 1350, FONT = '"Hiragino Maru Gothic ProN", "Hiragino Sans", system-ui, sans-serif';
export interface Shot {
  /** 「12がつ24にち」, with the name of the festival of the day. */
  date: string;
  score: string;
  rank: string;
  /** 「ぽん 512ひき ・ なかま 49」. */
  line: string;
}

const CSS = `
.gy-shot{position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(14,6,40,.94);padding:calc(var(--gs-safe-top,0px) + 14px) 14px calc(var(--gs-safe-bottom,0px) + 16px)}
.gy-shot img{min-height:0;flex:0 1 auto;max-width:100%;max-height:calc(100% - 118px);border-radius:16px;box-shadow:0 0 0 3px #fff;-webkit-touch-callout:default;user-select:auto;-webkit-user-select:auto;touch-action:auto}
.gy-shot p{margin:0;color:#ffe27a;font:800 20px/1.2 ${FONT}}
.gy-shot .gy-btn{flex:none;min-width:170px}
`;

/** Letters as on the screen: dark below, a light edge, a filling from light to dark. */
function word(g: Ctx, str: string, x: number, y: number, size: number, [top, bottom, edge]: readonly [string, string, string], maxW = W - 90): void {
  g.font = `800 ${size}px ${FONT}`;
  const w = g.measureText(str).width;
  if (w > maxW) { size *= maxW / w; g.font = `800 ${size}px ${FONT}`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
  g.strokeStyle = '#2c0b3f'; g.lineWidth = size * 0.3; g.strokeText(str, x, y + size * 0.07);
  g.strokeStyle = edge; g.lineWidth = size * 0.15; g.strokeText(str, x, y);
  const c = g.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.45);
  c.addColorStop(0, top); c.addColorStop(1, bottom);
  g.fillStyle = c; g.fillText(str, x, y);
}
const GOLD = ['#fff3a0', '#ffa51f', '#fff'] as const, PINK = ['#ffe0f0', '#ff5fa8', '#fff'] as const, WHITE = ['#fff', '#e8dcff', '#5b2a7a'] as const, SKY = ['#e8fbff', '#6cc8ff', '#234a8c'] as const;

/** One step per frame: the plaza, each friend, the words. */
function steps(g: Ctx, a: () => Art, far: { w: number; h: number }, s: Shot): (() => void)[] {
  const friend = (i: number, x: number, y: number, r: number): (() => void) => () => {
    g.fillStyle = 'rgba(20,4,40,.4)'; g.beginPath(); g.ellipse(x, y + r * 1.08, r, r * 0.22, 0, 0, Math.PI * 2); g.fill();
    a().cast.draw(g, i, 'fly', x, y, r, 1.3, { acc: true, phase: i });
  };
  return [
    () => {
      const k = Math.max(W / far.w, H / far.h);
      g.save(); g.translate((W - far.w * k) / 2, (H - far.h * k) * 0.72); g.scale(k, k); a().far.drawStatic(g); g.restore();
      const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, 'rgba(20,8,52,.5)'); c.addColorStop(0.55, 'rgba(20,8,52,.12)'); c.addColorStop(1, 'rgba(20,8,52,.62)');
      g.fillStyle = c; g.fillRect(0, 0, W, H);
    },
    friend(0, 168, 880, 104), friend(3, 890, 880, 104), friend(1, 384, 1010, 110), friend(2, 662, 1010, 110),
    () => word(g, GAME.title, W / 2, 140, 150, GOLD),
    () => { word(g, s.date, W / 2, 272, 52, WHITE); word(g, s.rank, W / 2, 622, 88, PINK); },
    () => word(g, s.score, W / 2, 435, 192, WHITE),
    () => word(g, s.line, W / 2, 1258, 56, SKY),
  ];
}

export class Share {
  private file: File | null = null;
  private url = '';
  private busy = false;
  /** Number of the picture that is wanted; an older one that arrives late is dropped. */
  private turn = 0;
  private todo: (() => void)[] = [];
  private box: HTMLElement | null = null;
  private readonly parent: HTMLElement;
  private readonly onReady: () => void;

  /** The full picture was closed. */
  onClosed: () => void = () => undefined;
  constructor(parent: HTMLElement, onReady: () => void) {
    this.parent = parent;
    this.onReady = onReady;
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  get ready(): boolean {
    return !!this.file;
  }
  /** Address of the picture, for looking at it. */
  get picture(): string {
    return this.url;
  }
  clear(): void {
    this.turn++;
    this.todo = [];
    this.close();
    if (this.url) URL.revokeObjectURL(this.url);
    this.file = null;
    this.url = '';
  }
  /** Begin a new picture; `work` paints it. `far`: size of the plaza in its units. */
  prepare(shot: Shot, art: () => Art, far: { w: number; h: number }): void {
    this.clear();
    const turn = this.turn, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
    if (!g) return;
    this.todo = [...steps(g, art, far, shot), () => c.toBlob((b) => {
      c.width = c.height = 0;
      if (!b || turn !== this.turn) return;
      this.file = new File([b], 'gyupon.jpg', { type: 'image/jpeg' });
      this.url = URL.createObjectURL(b);
      this.onReady();
    }, 'image/jpeg', 0.92)];
  }
  /** One step, between two frames of the result. */
  work(): void {
    const step = this.todo.shift();
    if (!step) return;
    step();
    justPainted();
  }
  /** Inside the tap, and nothing awaited before `share`: Safari would refuse it. */
  open(): void {
    const { file } = this;
    if (!file || this.busy) return;
    const data = { files: [file] };
    let can = false;
    try {
      can = !!navigator.canShare?.(data);
    } catch {
      /* an old browser: show the picture */
    }
    if (!can) return this.show();
    this.busy = true; // a second tap while the sheet comes up would be refused
    navigator.share(data).catch((e: unknown) => {
      if ((e as Error)?.name !== 'AbortError') this.show(); // AbortError: the player closed the sheet
    }).finally(() => { this.busy = false; });
  }
  /** Closes the full picture; false when there was none. */
  close(): boolean {
    if (!this.box) return false;
    this.box.remove();
    this.box = null;
    this.onClosed();
    return true;
  }
  private show(): void {
    if (!this.url || this.box) return;
    const box = document.createElement('div'), img = document.createElement('img'), p = document.createElement('p'), b = document.createElement('button');
    box.className = 'gy-shot'; img.src = this.url; img.alt = 'まつりの しゃしん'; p.textContent = 'ながおしで ほぞん';
    b.type = 'button'; b.className = 'gy-btn gy-blue'; b.textContent = 'とじる'; b.addEventListener('click', () => this.close());
    box.append(img, p, b);
    this.parent.appendChild(box);
    this.box = box;
    b.focus({ preventScroll: true });
  }
}

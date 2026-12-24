/**
 * words: every card and shout of a running game in one place. play.ts says them, prepaint.ts
 * paints their letters before they are needed; a string that is not in here would be painted in
 * the middle of a game and cost a frame.
 */
import { CAST } from '../art/cast';
import type { TextStyle } from '../art/text';
import { GAME } from '../shell';
import { STAGES, T, type PieceKind, type StageMode } from '../sim/rules';
import { ITEMS } from './dex';
import { lineOf, nameOf, NIGHTS, STAGE_ORDER, tipOf, titleOf } from './stages';

/** Explained with a full card once in the life of a save. */
export type CardKey = 'chestnut' | 'giantHit' | 'giant' | 'bell' | 'parade' | 'none' | 'norope' | 'tickle' | 'crowd' | 'tie' | 'nopal';
/** `lamp` is no card, but is also said only once. */
export type Told = Partial<Record<CardKey | 'lamp', boolean>>;

export interface CardText {
  title: string;
  sub: string;
  edge: string;
  /** Said on the small plate when the card is not due; none = the picture says enough. */
  short?: string;
}
/** Width of the world (view.ts has it too, but draws). */
const W = 375;
const GREY = '#b9a9dd', RED = '#ff8a8a', GOLD = '#ffd23f';
const throwIt = (name: string): string => `${name}を ぶつけよう`;

export const CARDS: Record<CardKey, CardText> = {
  chestnut: { title: 'いがぐりだ！', sub: `${T.bigN}ひきで おすと こわせるよ`, edge: '#ffb38a' },
  giantHit: { title: 'いろが ちがう！', sub: '', edge: GOLD },
  nopal: { title: 'なかま なし…', sub: 'おなじ いろに ぶつけよう', edge: GREY },
  none: { title: 'だれも いない！', sub: 'ぐるっと かこもう', edge: GREY, short: 'だれも いない！' },
  norope: { title: 'なわは おやすみちゅう', sub: 'すこし まつと もどるよ', edge: GREY, short: 'なわ まって！' },
  tickle: { title: 'たりない！', sub: '3びき いじょう まぜて かこもう', edge: GREY, short: 'たりない！' },
  crowd: { title: 'おおすぎ！', sub: '', edge: RED, short: 'おおすぎ！' },
  tie: { title: 'おなじ かず！', sub: 'すくない いろを つくろう', edge: RED, short: 'おなじ かず！' },
  giant: { title: 'おおもの きた！', sub: '', edge: GOLD, short: 'おおもの きた！' },
  bell: { title: 'すずが でた！', sub: 'ぶつけて ならそう', edge: GOLD, short: 'すずが でた！' },
  parade: { title: 'ぎょうれつだ！', sub: 'ならびに そって とばそう', edge: GOLD, short: 'ぎょうれつだ！' },
};
export const subFor = (c: number): string => throwIt(CAST[c]!.name);
/** The festival takes more friends in one loop than a stage. */
export const crowdSub = (run: boolean): string => `${run ? T.crowdRun : T.crowd}ひきまでに しよう`;
export const OWN_BELL = 'おなじ いろを ぶつけよう';
export const newcomer = (c: number): string => `${CAST[c]!.name}も きた！`;

/** Cards of the practice, shown every time. */
export const LESSON_CARDS = {
  miss: { title: 'おしい！', sub: 'なかまの ほうへ とばそう' },
  wrong: { title: 'おしい！', sub: 'すくない いろが とぶよ' },
  same: { title: 'ぎゅっ！', sub: 'ちがう いろを いれよう' },
} as const;

interface ShoutText { str: string; size: number; style: TextStyle; sub?: string }
const say = (str: string, size: number, style: TextStyle, sub?: string): ShoutText => ({ str, size, style, ...(sub ? { sub } : {}) });
export const SHOUTS = {
  start: say('まつり スタート！', 40, 'gold'),
  lamp1: say('ちょうちん 3つで まつりだ！', 28, 'pink'),
  lamp2: say('あと 1かいで まつりだ！', 30, 'pink'),
  /** Two small words that say what a thing costs or brings. */
  help: say('おまけの なわ！', 40, 'gold'),
  finger: say('ゆびで ぐるっと', 30, 'gold'),
  bank: say('かべドン！', 34, 'sky'),
  all: say('いっせい！', 44, 'pink'),
  smash: say('ばきーん！', 40, 'gold'),
  bunch: say('ぎゅっ！', 34, 'gold'),
  bunchCost: say('ぎゅっ！', 34, 'gold', 'なわ -1'),
  gold: say('きんいろ！', 48, 'gold'),
  light: say('ぽっ！', 36, 'gold'),
  gate: say('×2！', 40, 'gold'),
  balloon: say('ぱーん！', 40, 'gold'),
  drum: say('どん！', 40, 'gold'),
  wake: say('おはよう！', 40, 'gold'),
  push: say('わっしょい！', 38, 'gold'),
  arrive: say('とうちゃく！', 48, 'gold'),
  bossHit: say('あたり！', 40, 'gold'),
  bossNo: say('ぽよん', 30, 'sky'),
  twin: say('ふたご！', 40, 'pink'),
  bell: say('ちりーん！', 44, 'gold'),
  fever: say('まつりだ！', 58, 'pink'),
  goal: say('できた！', 64, 'gold'),
  taught: say('できた！', 60, 'gold', 'まつりへ いこう！'),
  bigger: say('もっと おおきく！', 40, 'gold'),
  giant: say('どすこーい！', 42, 'gold'),
  giantBig: say('どすこーい！', 56, 'gold'),
} satisfies Record<string, ShoutText>;

/** What a friend is worth now: on the tag of the lantern, and said when it rises. */
export const worthTag = (n: number): string => `${n}ばい`;
export const worthLine = (n: number): string => `てんすう ${n}ばい！`;
export const TAG_SIZE = 17;
/** On the big lantern, over its ×N. */
export const LAST = 'さいごに', LAST_SIZE = 13;

/** One line under a newcomer on the strip. */
export const HELLO = {
  rope: 'なわは すこしで もどるよ',
  streak: 'つづけると てんすう アップ！',
  store: 'さいごの ぎゅーの ちから！',
} as const;
export const HELLO_SIZE = 18;
/** The practice, two lines each. */
export const LESSON_TEXT = [
  ['ぐるっと かこむと', 'すくない いろが とぶよ'],
  ['おされた', 'はんたいへ とぶよ'],
  ['おなじ いろに', 'あてると ×2！'],
] as const;

/** What a stage asks for, said at its start: the task, the ropes under it, its name above. */
export const GOAL_SIZE = 35, NAME_SIZE = 22;
/** The points of a shot on their way to the score. */
export const PAID = [26, 46] as const;
export const TIP_SIZE = 20;

/** A card's title, its line, and the small plate. */
export const CARD_SIZE = 31, CARD_SUB = 19, CARD_W = 292, PLATE_SIZE = 30;
/** Size and room of the second line of a shout. */
export const subSize = (size: number): number => Math.max(24, size * 0.5);

/** 「ぎゅーぽん！」 in two lines, whatever the title will be. */
export function titleLines(title = GAME.title): [string, string] {
  const c = [...title], m = Math.ceil(c.length / 2);
  return [c.slice(0, m).join(''), c.slice(m).join('')];
}

/** Letters to have ready: `str` at `size` in `style`, shrunk to `maxW` as when it is drawn. */
export interface Word { str: string; size: number; style: TextStyle; maxW?: number; to?: number }

type Add = (str: string, size: number, style: TextStyle, maxW?: number, to?: number) => void;
const N = '0123456789';
/** Collect words. */
function list(fill: (add: Add, card: (title: string, sub: string) => void, shout: (s: ShoutText) => void) => void): Word[] {
  const out: Word[] = [];
  const add: Add = (str, size, style, maxW, to) => void out.push({ str, size, style, ...(maxW ? { maxW } : {}), ...(to ? { to } : {}) });
  const card = (title: string, sub: string): void => { add(title, CARD_SIZE, 'gold', CARD_W); if (sub) add(sub, CARD_SUB, 'white', CARD_W); };
  const shout = (s: ShoutText): void => { add(s.str, s.size, s.style, W - 30); if (s.sub) add(s.sub, subSize(s.size), 'white', W - 36); };
  fill(add, card, shout);
  return out;
}

/** What every game says and counts: painted at the title, and kept. */
export const baseWords = (): Word[] => list((add, _card, shout) => {
  add(`${N},×+`, 18, 'white', undefined, 48); // score, ropes, the lantern
  for (const k of ['bank', 'all', 'smash', 'bunch', 'bigger', 'goal'] as const) shout(SHOUTS[k]);
  add(`+,${N}`, PAID[0], 'gold', undefined, PAID[1]);
  // numbers that grow: on the leader, on the badge, of a great shot, of the finale
  add(`+×${N}`, 22, 'gold', undefined, 56);
  add(`×${N}`, 16, 'pink', undefined, 33);
  add(`×${N}`, 50, 'pink', undefined, 66);
  add(`${N}ひき！`, 42, 'gold');
  add(`${N}ひき！`, 60, 'pink');
  add(`${N}ひき！`, 66, 'gold');
  add(`${N}ひき！`, 28, 'gold');
  add('ぜんぶ ぽーん！', 35, 'white');
  add(`${N},`, 40, 'white', undefined, 66);
  add(`${N}ひき → `, 24, 'white');
  add(`${N} /`, 25, 'white');
  add(`×${N}  おおい=`, 23, 'red');
  add(`×${N}`, 22, 'red');
  add('=', 20, 'red');
  add('=', 28, 'red');
  add('おおきく かこんで！', 46, 'gold');
  add('ぽーん', 22, 'gold');
  add('ぎゅっ', 20, 'white');
  add('まってね', 18, 'white');
  add('→', 22, 'white', undefined, 26);
});

/** A thing that can happen here explains itself: in full when it has not yet, on the plate after that. */
function cards(told: Told, keys: CardKey[], add: Add, card: (title: string, sub: string) => void): void {
  for (const k of keys) {
    const c = CARDS[k];
    if (!told[k]) {
      card(c.title, c.sub);
      if (k === 'crowd') for (const run of [true, false]) add(crowdSub(run), CARD_SUB, 'white', CARD_W);
      if (k === 'giant' || k === 'giantHit') CAST.forEach((_, i) => add(subFor(i), CARD_SUB, 'white', CARD_W));
    }
    if (c.short) add(c.short, PLATE_SIZE, 'gold', W - 60);
  }
}
const MISTAKES: CardKey[] = ['none', 'tickle', 'crowd', 'tie'];

/** A festival, and before the first one the practice. */
export const festivalWords = (told: Told, taught: boolean, hello = !taught): Word[] => list((add, card, shout) => {
  if (!taught) {
    for (const [a, b] of LESSON_TEXT) { add(a, 27, 'white', 214); add(b, 28, 'gold', 306); }
    for (const c of Object.values(LESSON_CARDS)) card(c.title, c.sub);
    shout(SHOUTS.finger); shout(SHOUTS.taught);
  }
  if (hello) for (const s of Object.values(HELLO)) add(s, HELLO_SIZE, 'white');
  for (const k of ['start', 'gold', 'lamp2', 'bell', 'fever', 'giant', 'giantBig'] as const) shout(SHOUTS[k]);
  add(worthLine(1).replace('1', N), subSize(SHOUTS.fever.size), 'white');
  add(worthTag(1).replace('1', N), TAG_SIZE, 'white');
  add(LAST, LAST_SIZE, 'white');
  if (!told.lamp) shout(SHOUTS.lamp1);
  cards(told, [...MISTAKES, 'norope', 'nopal', 'chestnut', 'giant', 'giantHit', 'bell', 'parade'], add, card);
  if (!told.parade) card(newcomer(3), '');
  add(newcomer(3), PLATE_SIZE, 'gold', W - 60);
  add('あと', 18, 'white');
});

const PIECE_SHOUTS: Partial<Record<PieceKind, (keyof typeof SHOUTS)[]>> = { balloon: ['balloon'], drum: ['drum'], gate: ['gate'], sleeper: ['wake'], lantern: ['light'], mikoshi: ['push', 'arrive'], boss: ['bossHit', 'bossNo'] };
/** What the pieces of a board say. */
export const pieceWords = (kinds: PieceKind[]): Word[] => list((_add, _card, shout) => { for (const k of new Set(kinds)) for (const s of PIECE_SHOUTS[k] ?? []) shout(SHOUTS[s]); });

/** One stage: first what it says at its start. `met`: its card was shown before. */
export const stageWords = (m: StageMode, told: Told, met: boolean, bonus: number, hello: boolean): Word[] => list((add, card, shout) => {
  const g = STAGES[m], has = (e: string): boolean => g.events.includes(e);
  add(lineOf(m), GOAL_SIZE, 'gold', W - 30);
  add(nameOf(m), NAME_SIZE, 'white', W - 60);
  add(`なわは +${N}ほん`, 24, 'white');
  if (bonus) shout(SHOUTS.help);
  if (hello) add(HELLO.streak, HELLO_SIZE, 'white');
  if (!met) card(titleOf(m), tipOf(m));
  add('あと', 18, 'white');
  add(`×${N}`, 18, 'gold');
  add(worthLine(1).replace('1', '234'), PLATE_SIZE, 'gold', W - 60);
  add(worthTag(1).replace('1', '234'), TAG_SIZE, 'white');
  shout(SHOUTS.bunchCost);
  if (g.goal?.type === 'twin') shout(SHOUTS.twin);
  if (has('giant')) { shout(SHOUTS.giant); shout(SHOUTS.giantBig); }
  if (has('bell') || g.moveBell) shout(SHOUTS.bell);
  if (has('bell') && !told.bell) add(OWN_BELL, CARD_SUB, 'white', CARD_W);
  cards(told, [...MISTAKES, 'nopal', ...(g.thorns ? ['chestnut' as const] : []), ...(has('giant') ? ['giant' as const, 'giantHit' as const] : []), ...(has('bell') ? ['bell' as const] : []), ...(has('parade') ? ['parade' as const] : [])], add, card);
  if (g.colorsLater) add(newcomer(g.colorsLater - 1), PLATE_SIZE, 'gold', W - 60);
}).concat(pieceWords((STAGES[m].pieces ?? []).map((p) => p.t)));

/** The presents: first what stands there at once. */
export const dexWords = (): Word[] => list((add) => {
  add('ずかん', 29, 'gold');
  add(`${N}/`, 20, 'white');
  for (const c of CAST) { add(c.name, 14, 'white', 78); add(c.name, 14, 'gold', 78); }
  add(`${N},ぽんでもらえるっあと`, 15, 'white');
  add('みんなに', 19, 'white');
  for (const i of ITEMS) { add(i.name, 21, 'gold', 212); add(i.how, 15, 'white'); }
  add('？？？', 21, 'white');
});
/** The logo of the home screen, painted again while the result or the map is looked at. */
export const logoWords = (): Word[] => list((add) => { const [a, b] = titleLines(); add(a, 76, 'gold'); add(b, 87, 'pink'); });

export const mapWords = (): Word[] => list((add) => {
  for (const m of STAGE_ORDER) { add(nameOf(m), 17, 'white', 190); add(nameOf(m), 17, 'dim', 190); }
  for (const n of NIGHTS) add(n, 22, 'gold');
  add('みちゆき', 30, 'gold');
  add('つぎへ', 17, 'white');
  add(`${N}/`, 17, 'white', undefined, 24);
}).concat(logoWords());

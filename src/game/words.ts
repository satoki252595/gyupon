/**
 * words: every card and shout of a running game in one place. play.ts says them, prepaint.ts
 * paints their letters before they are needed; a string that is not in here would be painted in
 * the middle of a game and cost a frame.
 */
import { CAST } from '../art/cast';
import type { TextStyle } from '../art/text';
import { RANKS, T } from '../sim/rules';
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
const GREY = '#b9a9dd', RED = '#ff8a8a', GOLD = '#ffd23f';
const throwIt = (name: string): string => `${name}を ぶつけよう`;

export const CARDS: Record<CardKey, CardText> = {
  chestnut: { title: 'いがぐりだ！', sub: `${T.bigN}ひきで おすと こわせるよ`, edge: '#ffb38a' },
  giantHit: { title: 'いろが ちがう！', sub: '', edge: GOLD },
  nopal: { title: 'なかま なし…', sub: 'おなじ いろに ぶつけよう', edge: GREY },
  none: { title: 'だれも いない！', sub: 'ぐるっと かこもう', edge: GREY, short: 'だれも いない！' },
  norope: { title: 'なわは おやすみちゅう', sub: 'すこし まつと もどるよ', edge: GREY, short: 'なわ まって！' },
  tickle: { title: 'たりない！', sub: '3びき いじょう まぜて かこもう', edge: GREY, short: 'たりない！' },
  crowd: { title: 'おおすぎ！', sub: `${T.crowd}ひきまでに しよう`, edge: RED, short: 'おおすぎ！' },
  tie: { title: 'おなじ かず！', sub: 'すくない いろを つくろう', edge: RED, short: 'おなじ かず！' },
  giant: { title: 'おおもの きた！', sub: '', edge: GOLD, short: 'おおもの きた！' },
  bell: { title: 'すずが でた！', sub: 'ぶつけて ならそう', edge: GOLD, short: 'すずが でた！' },
  parade: { title: 'ぎょうれつだ！', sub: 'ならびに そって とばそう', edge: GOLD, short: 'ぎょうれつだ！' },
};
export const subFor = (c: number): string => throwIt(CAST[c]!.name);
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
  almost: say('あと 1かいで まつりだ！', 30, 'pink'),
  finger: say('ゆびで ぐるっと', 30, 'gold'),
  bank: say('かべドン！', 34, 'sky'),
  all: say('いっせい！', 44, 'pink'),
  smash: say('ばきーん！', 40, 'gold'),
  bunch: say('ぎゅっ！', 34, 'gold'),
  bunchCost: say('ぎゅっ！', 34, 'gold', 'なわ -1'),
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
  fever: say('まつりだ！', 58, 'pink', 'てんすう 2ばい'),
  goal: say('できた！', 64, 'gold'),
  taught: say('できた！', 60, 'gold', 'まつりへ いこう！'),
  bigger: say('もっと おおきく！', 40, 'gold'),
  giant: say('どすこーい！', 42, 'gold'),
  giantBig: say('どすこーい！', 56, 'gold'),
} satisfies Record<string, ShoutText>;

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

/** Letters to have ready: `str` at `size` in `style`, shrunk to `maxW` as when it is drawn. */
export interface Word { str: string; size: number; style: TextStyle; maxW?: number; to?: number }

/** What a game may say, the first needs first. `to`: also every size up to this one. */
export function gameWords(W: number): Word[] {
  const out: Word[] = [];
  const add = (str: string, size: number, style: TextStyle, maxW?: number, to?: number): void => void out.push({ str, size, style, ...(maxW ? { maxW } : {}), ...(to ? { to } : {}) });
  const card = (title: string, sub: string): void => { add(title, CARD_SIZE, 'gold', CARD_W); if (sub) add(sub, CARD_SUB, 'white', CARD_W); };
  const N = '0123456789';
  for (const c of Object.values(LESSON_CARDS)) card(c.title, c.sub);
  for (const [a, b] of LESSON_TEXT) { add(a, 27, 'white', 214); add(b, 28, 'gold', 306); }
  for (const s of Object.values(HELLO)) add(s, HELLO_SIZE, 'white');
  add(`${N},×+`, 18, 'white', undefined, 48); // score, ropes, the lantern
  for (const c of Object.values(CARDS)) {
    card(c.title, c.sub);
    if (c.short) add(c.short, PLATE_SIZE, 'gold', W - 60);
  }
  CAST.forEach((_, i) => { add(subFor(i), CARD_SUB, 'white', CARD_W); card(newcomer(i), ''); add(newcomer(i), PLATE_SIZE, 'gold', W - 60); });
  add(OWN_BELL, CARD_SUB, 'white', CARD_W);
  for (const s of Object.values(SHOUTS) as ShoutText[]) {
    add(s.str, s.size, s.style, W - 30);
    if (s.sub) add(s.sub, subSize(s.size), 'white', W - 36);
  }
  add(`+,${N}`, PAID[0], 'gold', undefined, PAID[1]);
  for (const m of STAGE_ORDER) {
    add(lineOf(m), GOAL_SIZE, 'gold', W - 30);
    add(nameOf(m), NAME_SIZE, 'white', W - 60);
    card(titleOf(m), tipOf(m));
  }
  // numbers that grow: on the leader, on the badge, of a great shot, of the finale
  add(`×${N}`, 22, 'gold', undefined, 56);
  add(`×${N}`, 16, 'pink', undefined, 33);
  add(`×${N}`, 50, 'pink', undefined, 66);
  add(`+${N}`, 22, 'gold');
  add(`${N}ひき！`, 42, 'gold');
  add(`${N}ひき！`, 60, 'pink');
  add(`${N}ひき！`, 66, 'gold');
  add('ぜんぶ ぽーん！', 35, 'white');
  add(`${N}ひき！`, 28, 'gold');
  add(`${N}ひき → `, 24, 'white');
  add(`${N} /`, 25, 'white');
  add(`×${N}  おおい=`, 23, 'red');
  add('=', 20, 'red');
  add('=', 28, 'red');
  add('おおきく かこんで！', 46, 'gold');
  add('ぽーん', 22, 'gold');
  add('ぎゅっ', 20, 'white');
  add('まってね', 18, 'white');
  add('あと', 18, 'white');
  add('→', 22, 'white', undefined, 26);

  add(`なわは +${N}ほん`, 24, 'white');
  // the map
  add('みちゆき', 30, 'gold');
  add('つぎへ', 17, 'white');
  for (const n of NIGHTS) add(n, 22, 'gold');
  for (const m of STAGE_ORDER) { add(nameOf(m), 17, 'white', 190); add(nameOf(m), 17, 'dim', 190); }
  add(`${N}/`, 17, 'white', undefined, 24);
  // the result: it opens at once, so its letters must be there
  for (const s of ['おしまい！', 'クリア！', 'おしい！', 'ざんねん…']) { add(s, 57, 'gold', W - 130); add(s, 57, 'sky', W - 130); }
  add(`${N},`, 40, 'white', undefined, 66);
  for (const [, r] of RANKS) { add(r, 34, 'pink', W - 60, 39); add(`「${r}」まで あと ${N},`, 13, 'dim', W - 36, 21); }
  for (const s of ['しんきろく！', 'いちばん うえの くらい！']) add(s, 24, 'gold', W - 36, 31);
  add(`さいこうまで あと ${N},`, 13, 'white', W - 36, 21);
  add(`あと ${N},ひきほんかいこ`, 40, 'gold', W - 50, 58);
  add(`${N} /ひき`, 24, 'white');
  for (const s of ['なわを つかいきった', 'じかん ぎれ', `なわを ${N}ほん のこすと`]) add(s, 13, 'white', W - 40, 21);
  return out;
}

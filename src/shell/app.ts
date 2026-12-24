/**
 * app: the wiring of all shell parts, once, so that a game only supplies the game.
 *
 *   bootGame({ audio: manifest, track: 'festival', save: {...}, create: (app) => new MyGame(app) });
 *
 * What it takes care of: title -> start (never waiting for sound), pause and resume, updates on
 * the title only, sound and pause buttons, resolution step-down, healing of painted canvases,
 * a lost WebGL context, bullet time, telemetry and `window.__dbg`.
 */

import { ShellAudio } from './audio';
import type { AudioManifest } from './audioManifest';
import { GAME, isDebug } from './config';
import { registerDebug } from './debug';
import { FpsMeter } from './fps';
import { installGlGuard, type GlGuard } from './glguard';
import { createHud, ICONS, type Hud, type HudButton } from './hud';
import { installLifecycle, type Lifecycle, type PauseAction } from './lifecycle';
import { BulletTime, Loop, type FrameInfo } from './loop';
import { attachPointer, type PointerBinding, type PointerHandlers, type PointerStats } from './pointer';
import { ownBuild, registerPwa, type PwaHandle } from './pwa';
import { QualityGovernor } from './quality';
import { Repaints } from './repaint';
import { createSave, createTelemetry, loadJSON, saveJSON, type Save, type SaveOptions, type Telemetry } from './save';
import { showStartGate } from './startGate';
import { watchTurn } from './turn';
import { mountViewport, type GameRect, type ViewportHandle } from './viewport';

export interface App<S extends object> {
  readonly viewport: ViewportHandle;
  readonly loop: Loop;
  readonly fps: FpsMeter;
  readonly audio: ShellAudio;
  readonly repaints: Repaints;
  readonly quality: QualityGovernor;
  readonly bullet: BulletTime;
  readonly save: Save<S>;
  readonly telemetry: Telemetry;
  readonly hud: Hud;
  readonly updates: PwaHandle;
  readonly pauseButton: HudButton;
  readonly soundButton: HudButton;
  readonly pointer: PointerBinding;
  /** False while the title is showing. */
  readonly started: boolean;
  /** Pause with the resume overlay (the pause button does this). */
  pause(): void;
  /** Call when a menu or a result opens: the only moment the resolution may change. */
  safeScreen(): void;
}

export interface Game {
  /** One tick of 1/60 s. */
  update(dt: number, tick: number): void;
  render(alpha: number, info: FrameInfo): void;
  /** The canvas changed its size or resolution; it is redrawn right after. */
  resize(rect: GameRect): void;
  /** New run. */
  start(seed: number, stage: number): void;
  seed(): number;
  stage(): number;
  /** Plain data for `__dbg.state()`. */
  state(): unknown;
  /** The one entry for commands: touch, bots and `__dbg.act()` all come through here. */
  act(cmd: unknown): unknown;
  pointer: PointerHandlers;
  /** The title was tapped. */
  onStart?(): void;
  /** The game was paused: let go of whatever the finger holds. */
  onPause?(): void;
  /** Playing goes on after a pause. */
  onResume?(): void;
  /** WebGL came back empty: build programs, buffers and textures again. */
  restoreGl?(): void;
  /** May a waiting update reload the page now? The title always may; add e.g. the result screen. */
  isSafe?(): boolean;
  /** Slow motion wished by the game, multiplied with bullet time. Real clock in ms. */
  timeScale?(nowMs: number): number;
  /** Buttons on the pause overlay. */
  pauseActions?(): PauseAction[];
  /** More entries for `__dbg`. */
  debug?: Record<string, unknown>;
}

export interface BootOptions<S extends object> {
  audio: AudioManifest;
  /** Music that starts with the game. */
  track: string;
  /** Effects that are loaded before that track. */
  early?: readonly string[];
  save: SaveOptions<S>;
  /** '2d', or 'none' when the game takes its own WebGL context. Default 'none'. */
  context?: '2d' | 'none';
  /** Widest shape of the game column, width / height. */
  maxAspect?: number;
  /** False when the game draws its own logo. */
  titleText?: boolean;
  /** Drags may start at the very edge of the page; Safari's back swipe is held off. */
  ownEdges?: boolean;
  create: (app: App<S>) => Game;
}

export interface Booted<S extends object> {
  app: App<S>;
  game: Game;
}

export function bootGame<S extends object>(opts: BootOptions<S>): Booted<S> {
  const debug = isDebug();
  const query = new URLSearchParams(location.search);
  let game: Game | null = null;
  let started = false;
  let lifecycle: Lifecycle | null = null;
  let guard: GlGuard | null = null;

  const save = createSave<S>(opts.save);
  const telemetry = createTelemetry({ save: save.loaded }, { build: ownBuild() });
  const repaints = new Repaints();
  const bullet = new BulletTime();
  const fps = new FpsMeter();
  const audio = new ShellAudio({
    manifest: opts.audio,
    meter: debug,
    first: opts.track,
    ...(opts.early ? { early: opts.early } : {}),
    onUnlock: () => {
      repaints.look(); // WebKit may drop painted canvases at this very moment
      telemetry.push({ t: 'sound', unlocks: audio.stats.unlocks, replaced: audio.stats.replaced });
    },
  });
  const settings = loadJSON<{ muted?: boolean }>('settings') ?? {};
  if (settings.muted) audio.setMuted(true);

  const viewport = mountViewport({
    context: opts.context ?? 'none',
    ...(opts.maxAspect ? { maxAspect: opts.maxAspect } : {}),
    backdrop: GAME.backdrop,
    onResize: (rect) => {
      if (!game) return;
      game.resize(rect);
      loop.redraw();
    },
  });
  const quality = new QualityGovernor({
    // during play this is only a wish; see safeScreen()
    onAsk: (dpr) => telemetry.push({ t: 'quality', dpr }),
  });
  // ?dbg=1&quality=off: scripts that compare pictures want one resolution
  const adapt = !(debug && query.get('quality') === 'off');

  const loop: Loop = new Loop({
    fps,
    beforeFrame: (now) => loop.setTimeScale(bullet.value(now) * (game?.timeScale?.(now) ?? 1)),
    update: (dt, tick) => game?.update(dt, tick),
    render: (alpha, info) => {
      if (adapt && !info.paused) quality.frame(info.frameMs);
      if (!guard?.lost) game?.render(alpha, info);
    },
  });
  loop.pause('title');

  const updates = registerPwa({ isSafe: () => !started || !!game?.isSafe?.() });
  const hud = createHud(viewport.root);

  const app: App<S> = {
    viewport, loop, fps, audio, repaints, quality, bullet, save, telemetry, hud, updates,
    get pauseButton() {
      return pauseBtn;
    },
    get soundButton() {
      return soundBtn;
    },
    get pointer() {
      return pointer;
    },
    get started() {
      return started;
    },
    pause: () => lifecycle?.pause('user'),
    safeScreen: () => viewport.setMaxDpr(quality.reset()),
  };
  let pointer!: PointerBinding;
  const soundIcon = (): [string, string] => (audio.muted ? [ICONS.soundOff, 'おとを だす'] : [ICONS.soundOn, 'おとを けす']);
  const soundBtn = hud.button(...soundIcon(), () => {
    audio.setMuted(!audio.muted);
    saveJSON('settings', { ...settings, muted: audio.muted });
    soundBtn.set(...soundIcon());
  });
  const pauseBtn = hud.button(ICONS.pause, 'とめる', () => app.pause());
  pauseBtn.show(false);
  const g = (game = opts.create(app));
  g.resize(viewport.rect());

  if ((opts.context ?? 'none') === 'none') {
    guard = installGlGuard({
      canvas: viewport.canvas,
      parent: viewport.root,
      onLost: () => {
        loop.pause('gl');
        telemetry.push({ t: 'gl-lost' });
      },
      onRestore: () => {
        g.restoreGl?.();
        repaints.uploadAll();
        repaints.look();
        g.resize(viewport.rect());
        loop.resume('gl');
        loop.redraw();
      },
      beforeReload: () => {
        save.write();
        telemetry.flush();
      },
    });
  }

  pointer = attachPointer(viewport.canvas, g.pointer, { toLocal: viewport.toLocal, ...(opts.ownEdges ? { ownEdges: true, edgeBand: 0, coalesced: true } : {}) });
  showStartGate({
    parent: viewport.root,
    audio,
    ...(opts.titleText === false ? {} : { title: GAME.title }),
    link: { text: 'クレジット', href: './credits.html' },
    onStart: () => {
      started = true;
      pauseBtn.show(true);
      telemetry.push({ t: 'start', w: viewport.rect().width, h: viewport.rect().height, dpr: window.devicePixelRatio });
      lifecycle = installLifecycle({
        parent: viewport.root,
        audio,
        ...(g.pauseActions ? { actions: () => g.pauseActions!() } : {}),
        onPause: (reason) => {
          loop.pause('lifecycle');
          pauseBtn.show(false);
          bullet.end(performance.now(), 0);
          g.onPause?.();
          save.write();
          telemetry.push({ t: 'pause', reason, p95: fps.snapshot().p95Ms, heals: repaints.heals });
          telemetry.flush();
        },
        onResume: () => {
          repaints.look();
          quality.gap();
          loop.resume('lifecycle');
          pauseBtn.show(true);
          g.onResume?.();
        },
      });
      // back from the background: all at once, while the resume screen is up and nobody plays
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && repaints.check().length) loop.redraw();
      });
      audio.music.play(opts.track);
      repaints.look();
      repaints.watch();
      g.onStart?.();
      loop.resume('title');
    },
  });

  // a phone held sideways leaves no room for the plaza
  watchTurn(viewport.root, () => lifecycle?.pause('user'));

  document.getElementById('boot')?.remove(); // the words that stood there while the script was loading

  registerDebug(
    { loop, fps, viewport, audio, quality, repaints, ...(guard ? { gl: guard } : {}), lifecycle: () => lifecycle },
    {
      state: () => g.state(),
      act: (c) => g.act(c),
      start: (seed, stage) => g.start(seed, stage),
      seed: () => g.seed(),
      stage: () => g.stage(),
      build: ownBuild(),
      telemetry: () => telemetry.data(),
      updates: () => updates.info,
      pointer: (): PointerStats => ({ ...pointer.stats }),
      ...g.debug,
    },
  );

  loop.start();
  return { app, game: g };
}

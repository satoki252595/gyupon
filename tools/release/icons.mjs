// Renders the home-screen icons, the favicon and the social card with the real cast
// (tools/release/icon-art.ts draws them with src/art).
//   npm run icons
// Writes public/icons/{icon-512,icon-192,icon-maskable-512,apple-touch-icon,favicon}.png and
// public/social-card.png (1200x630). All opaque: iOS paints transparent icons black.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { launch, GAME, ROOT } from '../browser.mjs';

const out = path.join(ROOT, 'public');
const dir = path.join(ROOT, '.scratch/icons');
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
await build({
  configFile: false, root: ROOT, logLevel: 'error', publicDir: false,
  build: { outDir: dir, emptyOutDir: true, lib: { entry: path.join(import.meta.dirname, 'icon-art.ts'), name: 'IconArt', formats: ['iife'], fileName: () => 'art.js' } },
});
const browser = await launch('chromium');
try {
  const page = await browser.newPage();
  await page.addScriptTag({ path: path.join(dir, 'art.js') });
  const shoot = async (file, w, h, what, arg) => {
    const url = await page.evaluate(([w, h, what, arg]) => {
      // twice the size, then down: small icons stay smooth
      const k = what === 'icon' ? Math.max(1, Math.round(1024 / w)) : 1;
      const c = Object.assign(document.createElement('canvas'), { width: w * k, height: h * k });
      const g = c.getContext('2d');
      if (what === 'icon') window.IconArt.icon(g, w * k, arg);
      else window.IconArt.card(g, arg);
      const d = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const q = d.getContext('2d', { alpha: false });
      q.imageSmoothingQuality = 'high';
      q.drawImage(c, 0, 0, w, h);
      return d.toDataURL('image/png');
    }, [w, h, what, arg]);
    fs.writeFileSync(path.join(out, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`${file} ${w}x${h} ${Math.round(fs.statSync(path.join(out, file)).size / 1024)} KB`);
  };
  await shoot('icons/icon-512.png', 512, 512, 'icon', 0.9);
  await shoot('icons/icon-192.png', 192, 192, 'icon', 0.9);
  await shoot('icons/apple-touch-icon.png', 180, 180, 'icon', 0.9);
  await shoot('icons/favicon.png', 64, 64, 'icon', 1);
  // the platform may crop a maskable icon to a circle of 80 % of the width
  await shoot('icons/icon-maskable-512.png', 512, 512, 'icon', 0.76);
  await shoot('social-card.png', 1200, 630, 'card', GAME.title);
} finally {
  await browser.close();
}

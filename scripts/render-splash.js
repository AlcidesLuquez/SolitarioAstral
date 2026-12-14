/**
 * Renderiza las pantallas de inicio de iOS (src/design/splash/splash.html) con Chrome headless,
 * una por tamaño de iPhone y orientación, en public/splash/. Imprime las etiquetas <link> para
 * index.html.
 *
 * Uso: node scripts/render-splash.js   (CHROME=ruta/al/chrome si no está en el lugar habitual)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = pathToFileURL(join(root, 'src/design/splash/splash.html')).href;
const outDir = join(root, 'public/splash');

const DEFAULT_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chromeArg = process.env.CHROME ?? DEFAULT_CHROME;
if (typeof chromeArg !== 'string' || chromeArg.includes('\0') || !existsSync(chromeArg)) {
  throw new Error('No se encontró Chrome: definir CHROME con la ruta al ejecutable.');
}
const chrome = resolve(chromeArg);

/** Pantallas de iPhone en puntos CSS (vertical) y densidad. */
const DEVICES = [
  [440, 956, 3], // 16 Pro Max, 17 Pro Max
  [420, 912, 3], // Air
  [430, 932, 3], // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [414, 736, 3], // 6/7/8 Plus
  [402, 874, 3], // 16 Pro, 17, 17 Pro
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [390, 844, 3], // 12, 13, 14, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [375, 667, 2], // SE (2.ª y 3.ª), 6/7/8
];

mkdirSync(outDir, { recursive: true });
const links = [];
for (const [w, h, dpr] of DEVICES) {
  for (const orientation of ['portrait', 'landscape']) {
    const [cssW, cssH] = orientation === 'portrait' ? [w, h] : [h, w];
    // Chrome headless no achica la ventana por debajo de ~500 px: se renderiza en píxeles
    // reales con densidad 1 (el diseño usa vmin, así que escala igual).
    const [pxW, pxH] = [cssW * dpr, cssH * dpr];
    const name = `splash-${String(pxW)}x${String(pxH)}.png`;
    execFileSync(chrome, [
      '--headless=new',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      // Perfil temporal: no tocar el perfil de Chrome del usuario.
      `--user-data-dir=${join(tmpdir(), 'solitario-splash-chrome')}`,
      '--force-device-scale-factor=1',
      `--window-size=${String(pxW)},${String(pxH)}`,
      '--virtual-time-budget=2000',
      `--screenshot=${join(outDir, name)}`,
      `${page}?dpr=${String(dpr)}`,
    ]);
    const media =
      `(device-width: ${String(w)}px) and (device-height: ${String(h)}px) and ` +
      `(-webkit-device-pixel-ratio: ${String(dpr)}) and (orientation: ${orientation})`;
    links.push(`<link rel="apple-touch-startup-image" media="${media}" href="./splash/${name}" />`);
  }
}
console.log('%s', links.join('\n'));

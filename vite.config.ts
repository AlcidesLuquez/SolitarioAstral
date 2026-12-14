/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

const SW_FILE = 'sw.js';
const PLACEHOLDER = '__PRECACHE_MANIFEST__';
/** Archivos de `public/` (Vite los copia tal cual: no pasan por el bundle). Mantener al día. */
// Las pantallas de inicio de iOS (public/splash, 3,6 MB) no se precachean: iOS las pide al
// instalar la app, y precacharlas haría pesar 24 imágenes en cada iPhone.
const PUBLIC_FILES = [
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

/** FNV-1a de 32 bits: alcanza para versionar la caché (no es criptográfico). */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * Inyecta en el service worker la lista de archivos del build y una versión derivada de sus
 * nombres (con hash): cada build nuevo invalida la caché anterior.
 */
function precacheManifest(): Plugin {
  return {
    name: 'solitario-precache-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      // El catálogo es una herramienta de diseño: no hace falta offline.
      const files = [
        ...Object.keys(bundle).filter(
          (name) => name !== SW_FILE && !name.endsWith('.map') && !name.includes('catalog'),
        ),
        ...PUBLIC_FILES,
      ].sort();
      const version = fnv1a(files.join('\n'));
      const chunk = bundle[SW_FILE];
      if (chunk?.type !== 'chunk' || !chunk.code.includes(PLACEHOLDER)) {
        this.error('No se encontró el marcador del service worker');
      }
      // Comillas escapadas: el JSON queda válido dentro de un literal con ' o con ".
      const json = JSON.stringify({ version, files }).replaceAll('"', '\\"');
      chunk.code = chunk.code.replace(PLACEHOLDER, json);
    },
  };
}

export default defineConfig({
  // Rutas relativas: el build funciona tanto en la raíz como en un subpath de GitHub Pages.
  base: './',
  plugins: [precacheManifest()],
  build: {
    target: 'es2022',
    sourcemap: true,
    rolldownOptions: {
      // Multipágina (el juego y el catálogo visual) y el service worker con nombre fijo.
      input: { main: 'index.html', catalog: 'catalog.html', sw: 'src/pwa/sw.ts' },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'sw' ? SW_FILE : 'assets/[name]-[hash].js'),
      },
    },
  },
  server: {
    host: true, // accesible desde el iPhone en la misma red
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Los tests de contraste leen tokens.css con `?raw`; sin esto Vitest lo devuelve vacío.
    css: { include: [/tokens\.css/] },
  },
});

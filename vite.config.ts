/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: el build funciona tanto en la raíz como en un subpath de GitHub Pages.
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  server: {
    host: true, // accesible desde el iPhone en la misma red
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});

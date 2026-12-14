/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: el build funciona tanto en la raíz como en un subpath de GitHub Pages.
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    rolldownOptions: {
      // Multipágina: el juego y el catálogo visual de cartas.
      input: { main: 'index.html', catalog: 'catalog.html' },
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

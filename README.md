# Solitario — astral y natural

Solitario (Klondike, Spider y FreeCell) para jugar en el iPhone desde Safari, instalable como PWA.
Transparente: mezcla con semilla verificable, sin anuncios, sin compras, sin tracking y sin llamadas
de red durante el juego.

> Estado: **Fase 0** — esqueleto y tooling. El plan completo está en `PROMPT-solitario.md`.

## Requisitos

- Node.js 20 o superior (probado con Node 22).

## Comandos

```sh
npm install        # instalar dependencias de desarrollo
npm run dev        # servidor de desarrollo (también accesible desde la red local, p. ej. el iPhone)
npm run build      # typecheck + bundle de producción en dist/
npm run preview    # servir dist/ localmente
npm run test       # tests unitarios (Vitest), una pasada
npm run test:watch # tests en modo watch
npm run lint       # ESLint + verificación de formato con Prettier
npm run format     # formatear todo con Prettier
npm run typecheck  # TypeScript sin emitir
npm run check      # lint + typecheck + test (gate de cada fase)
```

Para probar en el iPhone durante el desarrollo: `npm run dev`, y abrir en Safari la URL "Network"
que imprime Vite (el iPhone tiene que estar en la misma red Wi-Fi).

## Estructura

```
src/engine/core       tipos, RNG con semilla, mazo, historial, registro de variantes
src/engine/variants   reglas y layout de cada variante (klondike, spider, freecell)
src/design            design tokens y componentes SVG de cartas
src/ui                renderer, interacción y controles
src/pwa               manifest, service worker y persistencia
tests/                tests del motor, espejando src/engine
```

## Decisiones de tooling

- **TypeScript estricto**: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax` y chequeos de código no usado.
- **Motor puro, verificado por lint**: dentro de `src/engine` ESLint prohíbe `Math.random`,
  `Date`, `window`, `document`, `crypto`, timers y almacenamiento, e impide importar de `ui`,
  `design` o `pwa`. El azar y el tiempo entran como parámetros.
- **Vite con `base: './'`**: el build usa rutas relativas y funciona en un subpath de GitHub Pages.
- **Sin dependencias de runtime.** Las de desarrollo son Vite, TypeScript, Vitest, ESLint
  (`eslint`, `@eslint/js`, `typescript-eslint`, `globals`) y Prettier.

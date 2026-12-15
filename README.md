# Cartas con Diana ♥

Solitario astral y natural para jugar en el iPhone: **Klondike**, **Spider**, **FreeCell**,
**Yukon** y **Scorpion**,
con cartas dibujadas a mano en SVG (motivos de hojas, runas y constelaciones), en español y en
ruso.

**Jugar:** <https://alcidesluquez.github.io/SolitarioAstral/>

## Por qué existe

Las apps de solitario comerciales viven de anuncios, compras y "intentos", y no hay forma de
saber si el reparto es justo. Este juego es lo contrario:

- **Sin anuncios, sin compras, sin cuentas y sin tracking.** No hay analítica ni cookies.
- **Sin red mientras se juega.** Después de la primera visita funciona sin conexión; la partida,
  las preferencias y las estadísticas se guardan solo en el dispositivo.
- **Reparto verificable.** Cada mano sale de una semilla visible (por ejemplo `BR122-01A24`). La
  misma semilla, con el mismo juego y las mismas opciones, da siempre el mismo reparto: se puede
  anotar, compartir y volver a jugar. La mezcla es Fisher-Yates sobre un PRNG con semilla
  (sfc32), y el código está acá para revisarlo.
- **Las manos son aleatorias de verdad.** Como con un mazo real, algunas no tienen solución.
  Para aprender existe el **modo práctica** (en Opciones), que reparte solo manos que un solver
  verificó como ganables, explica las reglas y da consejos de cada juego, y lleva sus
  estadísticas aparte.

## Qué tiene

- Klondike (robar de a 1 o de a 3, vueltas al mazo configurables), Spider (1, 2 o 4 palos),
  FreeCell (de 0 a 4 celdas libres), Yukon (clásico o por palo, la variante rusa) y Scorpion.
- Progreso (2.0): logros que encienden constelaciones en el cielo de la mesa, mano del día con
  calendario lunar, luna y estaciones en la mesa, reversos, mesas y orlas para coleccionar,
  desafíos con reglas, puntaje y récords, y el camino del bosque (manos elegidas de antemano,
  cada vez más difíciles).
- Pulido (2.0): repetición de la victoria, diario de las últimas 30 partidas con "jugar otra
  vez", victorias por semana y juego favorito, sonido ambiente de bosque de noche (sintetizado),
  celebraciones distintas según la ocasión, velocidad de animación normal o rápida, palos
  elegibles en Spider de 1 y 2 palos, y en práctica, el motivo de cada jugada que no vale.
- Tocar una carta la manda al mejor lugar; también se puede arrastrar. Deshacer y rehacer sin
  límite.
- Pistas, botón para completar cuando ya no queda nada por decidir, reloj, sonidos suaves e
  índices grandes (todo opcional).
- Portada al abrir: continuar la partida, empezar otra, la mano del día, el camino del bosque,
  los desafíos, los logros, Opciones o Estadísticas.
- En Spider, las escaleras del mismo palo que quedan tapadas al repartir se ven en gris (se apaga en
  Opciones → Vista).
- Copia de seguridad (Opciones): un archivo con todo el progreso para guardar o restaurar, copias
  automáticas en el dispositivo y un recordatorio cuando hay progreso nuevo sin respaldo.
- Estadísticas por juego: partidas, victorias, rachas, mejor tiempo y horas jugadas.
- Español y ruso (índices Т/В/Д/К), elegido según el idioma del dispositivo y cambiable a mano.
- En la compu, se juega también con teclado: flechas, Enter, Espacio, Esc y H para la pista.

## Instalar en el iPhone

1. Abrir el link de arriba en **Safari**.
2. Tocar **Compartir → Agregar a pantalla de inicio**.
3. Abrirla una vez desde el ícono con conexión. Desde ahí funciona sin red.

## Desarrollo

Requiere Node.js 20 o superior. No tiene dependencias de runtime: solo TypeScript, Vite,
Vitest, ESLint y Prettier para desarrollar.

```sh
npm install
npm run dev     # servidor de desarrollo (también accesible desde el iPhone en la misma red)
npm run check   # lint + typecheck + tests
npm run build   # build de producción en dist/
```

Cada push a `main` pasa por `npm run check` y se publica en GitHub Pages con
[GitHub Actions](.github/workflows/deploy.yml).

- [docs/DESARROLLO.md](docs/DESARROLLO.md): arquitectura, motor, solver, PWA y despliegue.
- [docs/DECISIONES.md](docs/DECISIONES.md): decisiones de diseño y sus alternativas.

## Créditos

- Arte de cartas, íconos y runas: originales de este proyecto.
- Fuentes: Cormorant y Fira Sans Condensed, autoalojadas, bajo la SIL Open Font License
  (licencias en [src/design/fonts](src/design/fonts)).

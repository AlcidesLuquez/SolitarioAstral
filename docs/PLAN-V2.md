# Plan de la versión 2.0: gamificación

Rama `v2.0`. Se trabaja **una fase por vez**: cada una termina con check, build, docs y commit, y
se espera el visto bueno antes de seguir (desde la fase 3, el usuario pidió avanzar todas seguidas). `main` sigue siendo la versión publicada (1.x) hasta
que la 2.0 esté completa.

Principios que no cambian:

- **Todo local:** sin cuentas, sin servidor, sin red durante el juego. Los logros, el progreso y
  la mano del día se calculan en el dispositivo.
- **Las recompensas se ganan jugando,** nunca se compran.
- **El motor sigue puro.** El progreso y los logros son funciones puras con tests, y la fecha
  entra como parámetro.
- **Arte original** y estética astral y natural; ante la duda, menos ornamento.

## Fases

| Fase | Contenido                                                                 | Depende de |
| ---- | ------------------------------------------------------------------------- | ---------- |
| 1    | Progreso y logros (datos y detección)                                     | —          |
| 2    | Cielo de constelaciones en la portada                                     | 1          |
| 3    | Mano del día y calendario lunar                                           | 1          |
| 4    | Luna y estaciones en la mesa                                              | 3          |
| 5    | Coleccionables: reversos, fondos y orlas                                  | 2          |
| 6    | Desafíos con reglas, puntaje y récords                                    | 1          |
| 7    | Camino del bosque (manos curadas)                                         | 6          |
| 8    | Juegos nuevos: Yukon, Scorpion, Golf, Pyramid, TriPeaks                   | —          |
| 9    | Pulido: repetición, errores explicados, diario, gráficos, sonido ambiente | 1          |

### Fase 1: progreso y logros

- `src/pwa/progress.ts`:
  - el **registro de partidas** terminadas o abandonadas: juego, opciones, semilla, práctica,
    resultado, movimientos, tiempo, deshacer, pistas y fecha;
  - los **logros desbloqueados**, con su fecha;
  - una validación al leer, como el resto del almacenamiento.
- `src/pwa/achievements.ts`:
  - el catálogo de logros agrupados en constelaciones;
  - `evaluateAchievements(contexto)`, una función pura que devuelve los logros nuevos.
- La app cuenta los deshacer y las pistas de cada partida (y los guarda con la partida). Al
  terminar o abandonar una partida, la registra y evalúa los logros. Al abrir, evalúa los
  acumulativos, para que lo ya jugado cuente.
- Aviso breve al desbloquear un logro: «✦ Nuevo logro: …».
- Textos en español y ruso; tests del registro, de la validación y de cada logro.

### Fase 2: cielo de constelaciones

- Cada grupo de logros es una constelación de estrellas SVG, original y no calcada de cartas
  celestes reales.
- Un logro conseguido enciende su estrella; la constelación completa se dibuja con sus líneas.
- Un **cielo personal** en la portada, con un botón «Logros». Tocar una estrella dice qué es y
  cómo se consigue; los logros secretos no dicen cómo.
- Celebración distinta al completar una constelación.

### Fase 3: mano del día y calendario lunar

- La semilla del día sale de la fecha local (`AAAA-MM-DD` más el juego), con el mismo hash y RNG
  de siempre. Así es la misma mano para todos, sin servidor.
- Una mano por juego por día; el resultado se guarda.
- **Calendario lunar** del mes: cada día muestra la fase de la luna (cálculo astronómico
  aproximado, puro y con tests) y si la mano del día se jugó o se ganó. Lleva una racha de días
  seguidos.
- **Compartir el resultado:** un texto corto, sin datos personales, con la hoja de compartir del
  sistema o copiado al portapapeles. Por ejemplo: «Cartas con Diana · 14/12 Klondike · ganada en
  112 movimientos · 4:31».
- Logros nuevos: primera mano del día, 7 días seguidos y un mes entero.

### Fase 4: luna y estaciones en la mesa

- La mesa toma un matiz según la estación (hemisferio a elegir en Opciones) y muestra la luna
  del día en un rincón.
- En luna llena y luna nueva hay una mano del día especial con su propio logro.
- Los solsticios y equinoccios tienen un detalle visual propio.
- Todo opcional y discreto: la legibilidad primero.

### Fase 5: coleccionables

- **Reversos:** roble, sauce, aurora, eclipse y las cuatro estaciones.
- **Fondos de mesa:** bosque de noche, amanecer y nieve.
- **Orlas** para las figuras.
- Cada uno se desbloquea con un logro o con una constelación completa; se eligen en Opciones.
- Todo se ve en el catálogo (`/catalog.html`) y cumple el contraste.

### Fase 6: desafíos, puntaje y récords

- **Desafíos con reglas**, verificados por la app: sin deshacer, sin pistas, en menos de N
  movimientos o minutos, Klondike sin vueltas al mazo y FreeCell sin celdas.
- **Puntaje opcional:** una función pura por juego (por jugada más un bonus por tiempo) y récords
  personales por juego.

### Fase 7: camino del bosque

- Un sendero de manos verificadas con dificultad creciente. La dificultad se mide con el
  esfuerzo del solver (nodos y profundidad).
- Las semillas se curan **en desarrollo** con un script y quedan fijas en el código: el iPhone no
  tiene que buscarlas.
- Un mapa SVG en la portada: bosque, montaña y cielo. Cada tramo desbloquea el siguiente.

### Fase 8: juegos nuevos

- Primero **Yukon** y **Scorpion**: son de columnas y reutilizan el renderer.
- Después **Golf**, **Pyramid** y **TriPeaks**: necesitan pilas que se solapan en pirámide o en
  picos. Antes de tocar `core` o el renderer, se acuerda la abstracción nueva (regla del motor).
- Cada juego trae reglas, tests, solver, ayuda de «Cómo jugar» y sus propios logros.

### Fase 9: pulido

- **Repetición de la victoria:** los movimientos guardados se reproducen rápido.
- **Modo práctica:** explicar por qué una jugada no vale, con texto generado por la variante.
- **Diario:** las últimas 30 partidas con su semilla y un botón para volver a jugar cada una.
- **Estadísticas:** gráfico de victorias por semana y juego favorito.
- **Sonido ambiente** opcional (bosque de noche), sintetizado como los demás sonidos: sin
  archivos de audio con licencia.
- **Celebraciones distintas** según la ocasión: lluvia de estrellas, aurora o la constelación
  del signo.

## Datos y compatibilidad

- Claves nuevas en localStorage: `progress` (registro y logros) y `daily` (manos del día). Las
  claves de la 1.x no cambian de forma, así que la 2.0 lee el progreso de la 1.x sin migrar
  nada.
- Al pasar a 2.0 se evalúan los logros acumulativos con las estadísticas que ya existen.
- Versión: 2.0.0 al terminar; las fases intermedias van como 2.0.0-alfa.N en la rama.

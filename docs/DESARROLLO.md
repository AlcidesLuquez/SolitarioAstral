# Desarrollo

Documentación técnica de Cartas con Diana: comandos, arquitectura, motor, solver, PWA y
despliegue. La presentación del proyecto está en el [README](../README.md) y las decisiones de
diseño, con sus alternativas, en [DECISIONES.md](./DECISIONES.md).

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

**Catálogo visual**: `npm run dev` y abrir `/catalog.html`. Muestra las 52 cartas y el reverso en
tamaño grande y en tamaño Spider, mesas de ejemplo al ancho real de la pantalla y las pilas
vacías, con selector español/ruso.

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

## Idiomas

Toda la app tiene que estar en **español** y en **ruso**. Para eso, el motor no contiene textos
para el usuario: los errores y estados se devuelven como códigos (`illegal-move`,
`invalid-value`…) y la UI los traduce con diccionarios tipados (llegan en la Fase 4). El idioma se detecta del
dispositivo (español por defecto) y se puede cambiar a mano. En ruso, los índices de las cartas
son Т/В/Д/К en lugar de A/J/Q/K.

## Motor (`src/engine/core`)

- **Semillas**: 10 símbolos en base32 de Crockford (50 bits), mostradas como `ABCDE-FGHJK`. Al
  tipearlas no importan las mayúsculas ni los guiones, e `I`/`L`→`1` y `O`→`0`. La UI genera los
  bytes con `crypto.getRandomValues` y el motor los convierte con `seedFromBytes`.
- **PRNG**: sfc32, con el estado inicial derivado de la semilla con el hash cyrb128. Un test fija
  un vector de referencia calculado con una implementación independiente: si cambia el
  algoritmo, las semillas viejas dejarían de reproducir las mismas manos.
- **Mezcla**: Fisher-Yates con enteros sin sesgo (muestreo por rechazo, no
  `Math.floor(rng() * n)`). Hay tests chi-cuadrado de uniformidad.
- **Misma semilla + misma variante + mismas opciones = mismo reparto.**
- **Historial**: estados inmutables con deshacer/rehacer sin límite. Un move nuevo descarta la
  rama de rehacer.
- **Variantes**: cada una implementa `VariantRules<TOptions, TMove>` y se registra con
  `createRegistry`. `play()` valida el move y lo registra en el historial; un move ilegal no
  cambia nada.
- **Notación para tests**: `AH`, `10S`/`TS`, `#7C` (boca abajo), `KH.1` (segunda copia).

## Variantes

### Klondike (`src/engine/variants/klondike`)

- **Opciones**: `{ draw: 1 | 3, redeals: number | 'unlimited' }`. Por defecto se roba de a 1 con
  redeals ilimitados; los redeals numéricos van de 0 a 99.
- **Moves**:
  - `draw`: roba del stock. De a 3, la última robada queda arriba.
  - `recycle`: vuelve el waste al stock y consume un redeal.
  - `move { from, to, count }`: mueve cartas entre waste, fundaciones y tableau.
- **Reglas**:
  - En el tableau se construye descendente, alternando color.
  - Solo un Rey, o una escalera que empieza en Rey, va a una columna vacía.
  - Cualquier As abre una fundación vacía.
  - Se puede bajar una carta de la fundación al tableau.
  - La carta boca abajo que queda destapada se da vuelta sola, en el mismo move: deshacer la
    vuelve a tapar.
- **El reparto no depende de las opciones**: la misma semilla da la misma mano con robo de a 1 o
  de a 3.
- **`autoMoves` conservador**: una carta sube sola solo si es As o 2, o si las dos fundaciones del
  color opuesto ya tienen el rango anterior. Así nunca se lleva una carta que haga falta en el
  tableau.

## Sistema visual (`src/design`)

- **Design tokens** en `tokens.css`: colores, radios, sombras, tipografía, duraciones, umbral de
  detalle y franjas de solapado. `tests/design/contrast.test.ts` verifica el contraste WCAG de los
  pares críticos.
- **Sprite SVG único** (`sprite.ts`): palos, orla, emblemas de Ases, atributos de figuras, 12
  constelaciones, reverso y runas, como `<symbol>`. Cada carta solo arma `<use>` y texto real.
- **Dos niveles de detalle**: completo (orla, pips, medallones) y compacto (índice grande +
  símbolo). Por debajo de `--card-compact-below` (64px) se usa el compacto.
- **Franja de índice**: al solapar cartas boca arriba tiene que quedar visible al menos
  `--card-index-strip-*` del alto, para que se lean el valor, el palo y los descendentes (Q, J, Д).
- **Palos**: Agua = corazones, formado por dos hojas; Tierra = diamantes, un cristal; Fuego =
  tréboles, un trébol con brasas; Aire = picas, una pluma. Rojos en cobre, negros en índigo: se
  distinguen por color, luminosidad y forma.
- **Figuras**: medallones con la constelación del signo. J = rama y báculo (Explorador), Q =
  tiara lunar (Oráculo), K = corona de astas (Rey del bosque).
- **Fuentes OFL autoalojadas** con subconjuntos latino y cirílico: Cormorant (títulos) y Fira Sans
  Condensed (índices y UI). Licencias en `src/design/fonts`.

### FreeCell (`src/engine/variants/freecell`)

- **Opciones**: `{ freeCells: 0..4 }`, por defecto 4. Más de 4 no entran en la fila superior
  junto a las fundaciones.
- **Reparto**: 8 columnas boca arriba; las 4 primeras con 7 cartas y las 4 últimas con 6.
- **Reglas**:
  - En las columnas se construye alternando color; cualquier carta va a una columna vacía.
  - Cada celda guarda una sola carta.
  - No se bajan cartas de la fundación.
- **Supermove**: `(celdas libres + 1) × 2^(columnas vacías)`. Si el destino es una columna vacía,
  esa columna no cuenta.
- **`autoMoves`**: misma regla conservadora que Klondike (`variants/shared/foundation.ts`).

### Spider (`src/engine/variants/spider`)

- **Opciones**: `{ suits: 1 | 2 | 4, allowDealWithEmpty: boolean }`, por defecto 1 palo y sin
  repartir con columnas vacías. Siempre 104 cartas: 1 palo = picas; 2 palos = picas y corazones.
- **Reparto**: 10 columnas (4 de 6 y 6 de 5, solo la última boca arriba) y 50 cartas en el mazo.
- **Reglas**:
  - Se construye descendente sin importar el palo.
  - Solo se mueve en bloque una escalera del mismo palo.
  - Tocar el mazo reparte una carta a cada columna.
  - Una escalera K→A del mismo palo se retira sola a la fundación, también al repartir.
- **Desempate al tocar**: entre columnas se prefiere la del mismo palo.

### Yukon (`src/engine/variants/yukon`, v2)

- **Opciones**: `{ building: 'alternate' | 'suit' }`: color alternado (clásico) o mismo palo (la
  variante rusa).
- **Reparto**: 7 columnas; la columna i tiene i cartas boca abajo y 5 boca arriba (la primera,
  una sola). Sin mazo.
- **Reglas**: cualquier carta boca arriba se mueve con todas las que tiene encima, aunque no
  estén en escalera. Columna vacía: solo un Rey. Fundaciones de a una carta.
- Subidas automáticas: la regla de seguridad de siempre con color alternado; por palo, toda
  carta que puede subir es segura.

### Scorpion (`src/engine/variants/scorpion`, v2)

- **Opciones**: `{ emptyColumn: 'king' | 'any' }`.
- **Reparto**: 7 columnas de 7 (en las 4 primeras, 3 boca abajo) y 3 cartas de reserva que se
  reparten una vez sobre las 3 primeras columnas.
- **Reglas**: como Yukon, pero sobre el mismo palo. Una escalera Rey→As del mismo palo sube sola
  a una fundación dentro de `apply` (como en Spider); se gana con las cuatro.

## Progreso y logros (v2, `src/pwa/progress.ts` y `achievements.ts`)

- **Registro** (`progress`): las últimas 30 partidas ganadas o abandonadas, con juego, opciones,
  semilla, práctica, movimientos, tiempo, deshacer, pistas y día local (`AAAA-MM-DD`).
- **Logros**: un catálogo de 32 funciones puras agrupadas en cinco constelaciones (Corazón de
  Diana, Semilla, Raíz, Rama y Luna). `evaluateAchievements` recibe la partida recién terminada,
  las estadísticas, el registro y los deshacer y pistas de la partida en curso, y devuelve los
  logros nuevos.
  - **El Corazón de Diana** es la primera y la más fácil: primera partida, primera victoria, 5
    partidas, 3 victorias, 15 minutos, un deshacer, una pista y dos juegos distintos. Un test
    verifica que se complete con una primera hora de juego normal antes que cualquier otra.
    Completa, se enciende en el rosa del corazón de la portada.
  - Se evalúan también después de cada jugada, deshacer y pista, así los del corazón se avisan
    en el momento.
  - Los acumulativos (victorias, rachas, horas) se evalúan también al abrir la app, así cuenta
    lo jugado en la 1.x.
  - Los de destreza (sin deshacer, sin pistas, opciones difíciles) miran solo la partida ganada.
  - Los secretos no dicen cómo se consiguen hasta tenerlos (fase 2).
- La partida guardada lleva la cuenta de deshacer y pistas, así no se pierde al retomarla.
- Los textos están en `src/ui/i18n/achievements.ts`; un test exige los dos idiomas.
- **Cielo de logros** (`src/ui/sky.ts`): cada constelación tiene una forma original (un
  corazón, una semilla, raíces, una rama y una luna creciente) con una estrella por logro.
  - Desde la portada, «Logros» muestra las cinco constelaciones: estrellas encendidas o
    apagadas, líneas entre las encendidas y la constelación completa resaltada.
  - Tocar una estrella (o Enter con teclado) dice qué logro es y cuándo se consiguió. Los
    secretos se ven como «Logro secreto» hasta tenerlos.
  - Al completar una constelación, se dibuja sobre la mesa unos segundos (con la victoria, o al
    cerrar la portada si se completó con el progreso guardado).
- **Cielo vivo** (`skyBackdrop` en `sky.ts`): las cinco constelaciones están escondidas en el
  fondo de la mesa y de la portada (el corazón arriba a la izquierda). Sin logros, sus estrellas se ven como
  las demás del mosaico y no hay líneas. Cada logro enciende su estrella (titila suave) y dos
  vecinas encendidas se unen; una constelación completa se vuelve dorada (el
  corazón, rosa). El mosaico
  `table-sky.svg` ya no trae líneas fijas.
- El plan completo de la 2.0 está en [PLAN-V2.md](PLAN-V2.md).

## Interfaz (`src/ui`)

- **Portada** (`cover.ts`): un `<dialog>` a pantalla completa al abrir la app, con el título
  bilingüe y el emblema.
  - Continuar (si hay una partida empezada), nueva partida eligiendo el juego, Opciones y
    Estadísticas (todas las guardadas en el dispositivo).
  - Esc la cierra y deja la mesa como está. Desde Opciones, "Inicio y estadísticas" vuelve a
    ella.
- **Renderer genérico** (`board.ts` + `geometry.ts`): dibuja las pilas del `LayoutDescriptor`
  sin saber qué variante es.
  - El ancho de carta se ajusta al ancho y al alto de la pantalla, y define el nivel de detalle.
  - Las cartas son elementos persistentes que se mueven con animaciones FLIP (Web Animations
    API, solo `transform`).
- **Sesión** (`session.ts`, sin DOM y con tests): traduce toques y arrastres a moves mediante
  `describeMove` de la variante.
  - Al tocar, la carta va al mejor destino: fundación, columna con cartas, celda, columna vacía.
  - Después de cada move suben solas las cartas seguras (se puede apagar).
  - Deshacer revierte el move junto con sus subidas automáticas.
- **Interacción**: Pointer Events. Al tocar se resaltan los destinos legales. Un arrastre a un
  lugar ilegal vuelve con rebote; una carta sin destino se sacude. No hay modales de error.
- **Controles**: Nueva, Deshacer, Rehacer y Opciones. Van abajo en vertical y al costado en
  horizontal. En Opciones están la variante, las opciones de juego, las subidas automáticas, la
  semilla (copiar o ingresar) y el idioma.
- **Idioma**: se detecta del dispositivo (ruso si está entre sus idiomas; si no, español) y se
  cambia en Opciones. Los textos están en `src/ui/i18n`, tipados.
- **iOS**: `100dvh`, `safe-area-inset`, sin zoom por doble toque, sin rebote ni callout,
  objetivos táctiles de 44px y campos de 16px.

### Teclado

| Tecla                         | Acción                                                     |
| ----------------------------- | ---------------------------------------------------------- |
| Flechas                       | Mover el cursor (dentro de una columna, carta por carta)   |
| Enter                         | Jugar la carta señalada, como un toque (en el mazo, robar) |
| Espacio                       | Levantar cartas; con cartas levantadas, soltarlas          |
| Esc                           | Cancelar (o esconder el cursor)                            |
| H                             | Pista                                                      |
| Ctrl+Z / Ctrl+Shift+Z, Ctrl+Y | Deshacer / rehacer                                         |

La navegación es pura (`src/ui/keyboard-nav.ts`, con tests); `keyboard.ts` la conecta. El
cursor se anuncia por una región `aria-live` para lectores de pantalla.

### Ayudas y preferencias

- **Pista** (barra de controles):
  - Le pide al solver, en el worker y con un límite de 1,5 s, el primer move de una solución
    desde la posición actual.
  - Resalta las cartas y el destino. Si es robar o repartir, resalta el mazo.
  - Si no encuentra una solución, sugiere el move que deja la mejor posición y lo avisa.
  - Si no hay moves legales, avisa "No quedan movimientos".
- **Completar**: aparece cuando todo está boca arriba, el mazo vacío y cada columna en orden
  descendente. Sube todas las cartas animadas; se deshace de una vez.
- **Preferencias en Opciones**, todas guardadas:
  - Mostrar reloj (apagado por defecto).
  - Índices grandes: nivel compacto en todas las cartas, para leer mejor.
  - Sonidos: síntesis suave con Web Audio, sin archivos. Apagado por defecto.
- **Victoria**: constelación de cartas, movimientos, tiempo, racha y partidas ganadas. Los
  botones son "Nueva partida" y "Ver la mesa".

## Solver y modo práctica

El juego normal reparte manos aleatorias puras: como con un mazo real, algunas no tienen
solución. El **modo práctica** (apagado por defecto, en Opciones) es para aprender: reparte solo
manos que el solver verificó como ganables, y sus estadísticas se llevan aparte.

- **Motor** (`src/engine/solver`, puro):
  - Búsqueda best-first con estados ya vistos descartados por una clave canónica: columnas,
    celdas y fundaciones equivalentes se ordenan.
  - Heurística: cartas en la fundación, cartas tapadas, lugares libres, cartas bien apoyadas y
    qué tan tapada está la próxima carta de cada fundación.
  - No mide tiempo: avanza con `step(n)` y tiene un límite de nodos.
  - El solver ve las cartas boca abajo: "ganable" significa ganable conociendo todas las cartas,
    que es el criterio habitual.
- **Sucesores por variante** (`successors.ts`):
  - Podas clásicas: no mover una escalera que ya está bien apoyada, ni una columna entera a una
    vacía.
  - En Klondike, el mazo se comprime en macro-moves: robar hasta que una carta quede arriba y
    jugarla.
- **Cómo se verifica cada variante** (`plan.ts`):

  | Variante       | Verificación                                            | Presupuesto              |
  | -------------- | ------------------------------------------------------- | ------------------------ |
  | FreeCell       | búsqueda en el momento                                  | 20.000 nodos por semilla |
  | Klondike       | búsqueda en el momento                                  | 4.000 nodos por semilla  |
  | Spider 1 palo  | búsqueda en el momento                                  | 20.000 nodos por semilla |
  | Spider 2 palos | lista de semillas pre-verificadas (`verified-seeds.ts`) | —                        |
  | Spider 4 palos | no se verifica (el solver no las resuelve a tiempo)     | —                        |
  | Yukon          | búsqueda en el momento (todos los moves legales)        | 20.000 nodos por semilla |
  | Scorpion       | búsqueda en el momento (todos los moves legales)        | 20.000 nodos por semilla |

- **UI**:
  - `src/ui/solver.worker.ts` corre las búsquedas fuera del hilo de la interfaz, con un límite
    de 6 s.
  - Mientras busca, la mesa sigue jugable y la barra dice "Buscando mano de práctica…".
  - Una mano verificada muestra "✦ práctica" en la barra. En Opciones se lee "Mano de práctica:
    verificada, tiene solución" o "Mano aleatoria pura (sin verificar)".
  - Si no se encuentra a tiempo, se reparte una mano aleatoria marcada como no verificada.
- **Semillas de Spider 2 palos**: se regeneran con
  `FIND_SEEDS=80 npx vitest run find-winnable-seeds`, que tarda varios minutos. La salida se
  pega en `verified-seeds.ts`.

### Cómo jugar (modo práctica)

Reglas, consejos y controles de cada juego en `src/ui/i18n/help.ts`, en español y en ruso. Si
cambia una regla del motor, hay que cambiar el texto. Se abre:

- sola, la primera vez que se juega una partida de práctica de cada juego (`helpSeen` en las
  preferencias);
- tocando "✦ práctica" en la barra de estado;
- con el link "Cómo jugar" debajo de "Modo práctica" en Opciones.

Un test verifica que cada variante tenga ayuda en los dos idiomas, con la misma cantidad de
reglas y consejos.

## PWA y persistencia (`src/pwa`)

- **Instalación**: `manifest.webmanifest` (standalone) e íconos en `public/icons`. El ícono
  sale del emblema del dorso de las cartas.
  - `icon.svg` es la fuente del ícono normal; `src/design/icons/icon-maskable.svg`, la del
    maskable.
  - Los PNG se generan con Chrome headless (ver "Regenerar íconos").
- **Offline**: `src/pwa/sw.ts` precachea todo el build (HTML, JS, CSS, fuentes, íconos) y sirve
  cache-first.
  - El plugin `precacheManifest` de `vite.config.ts` inyecta la lista de archivos y una
    versión (hash de los nombres). Cada build nuevo reemplaza la caché vieja.
  - Los archivos de `public/` se listan a mano en `PUBLIC_FILES`.
  - El service worker solo se registra en el build, no en `npm run dev`.
- **Partida guardada**: se guarda variante, semilla, opciones y el registro de moves (con la
  posición de deshacer), no los estados.
  - Al abrir, se reparte con la semilla y se reaplican los moves validando cada uno. Si alguno
    no es legal (guardado corrupto o reglas cambiadas), se empieza una partida nueva.
- **Almacenamiento**: localStorage con prefijo versionado `solitario:v1:` y todo dentro de
  try/catch (modo privado o cuota llena no rompen el juego).
  - Claves: `game`, `settings` (idioma elegido, subida automática, última variante y sus
    opciones), `stats`, `progress` (diario de
    30 partidas y logros) y `daily` (manos del día jugadas).
- **Estadísticas**: se guardan por variante y combinación de opciones; la portada las muestra
  sumadas por juego (normal y práctica aparte), con el tiempo total jugado.
  - Una partida cuenta como jugada desde el primer move.
  - Empezar otra sin ganar corta la racha.
  - El tiempo corre desde el primer move y se pausa con la app en segundo plano o con la
    portada abierta.
  - Tiempo jugado (`playTimeMs`): al guardar se suma lo jugado desde la última vez, de a
    tramos de al menos un segundo. La partida guardada recuerda cuánto ya se sumó
    (`creditedMs`) para no contarlo dos veces al retomarla.

### Mano del día y luna (v2)

- `src/pwa/daily.ts`: la semilla del día es `createRng(día, 'daily:<juego>')` pasada a bytes,
  así todos los que abren la app el mismo día (en su fecha local) reciben la misma mano. Se
  juega con las opciones por defecto de cada juego.
- El registro `daily` guarda por día y juego el mejor resultado (una victoria no se pisa con un
  abandono). La racha cuenta días seguidos con alguna mano del día jugada; sigue viva hasta que
  termina el día siguiente.
- La partida guardada recuerda su modo (`src/pwa/game-mode.ts`: normal, del día, desafío o
  camino) para retomarla igual. Las manos especiales no cambian las opciones normales del
  jugador.
- `src/pwa/moon.ts`: la fase para dibujar sale del mes sinódico medio; los días de luna llena y
  nueva, del algoritmo de Meeus (minutos de error), en UTC para que sean los mismos para todos.
- Compartir usa `navigator.share` y, si no existe, el portapapeles. El texto lleva solo el
  día, el juego, los movimientos y el tiempo.

### Luna y estaciones en la mesa (v2)

- La barra de estado muestra la luna de hoy (con su nombre para lectores de pantalla) y, en los
  equinoccios y solsticios, un símbolo de sol.
- `src/pwa/seasons.ts`: equinoccios y solsticios por Meeus (cap. 27) y la estación del día. El
  hemisferio se elige en Opciones; en automático sale del huso horario (sin pedir ubicación).
- `.season-layer`: un matiz muy tenue abajo de la mesa según la estación (tokens
  `--season-*`) y un halo de sol arriba el día del evento. Se apaga con "Luna y estaciones".
- En luna llena y nueva hay una quinta mano del día (`moon` en el registro): Klondike de a 3 en
  luna llena y Spider de 2 palos en luna nueva. Sus logros piden ganar esa mano.

### Coleccionables (v2)

- `src/pwa/collection.ts`: listas de reversos (9), mesas (4) y orlas (4), y qué logro o
  constelación desbloquea cada uno (`REQUIREMENTS`). `effectiveChoice` vuelve al de base si lo
  elegido no está disponible.
- Arte en `src/design/collectibles-sprite.ts` (símbolos `back-<id>` y `orla-<id>` del sprite).
  Cada reverso cambia sus colores con variables CSS en `.card--back-<id>` (`card.css`), que se
  heredan dentro de los `<use>`. El nivel compacto usa el mismo dibujo con esos colores.
- Mesas: `data-table` en el `<body>` y reglas en `table.css` (`table-forest.svg`,
  `table-snow.svg`). Todo se ve en el catálogo.
- Al desbloquear algo, el aviso del logro suma "Nuevo en la colección".

### Desafíos, puntaje y récords (v2)

- `src/pwa/challenges.ts`: 8 desafíos (juego, opciones fijas y reglas). Cada intento busca una
  mano verificada con el solver (como el modo práctica). Las reglas "sin deshacer" y "sin
  pistas" desactivan esos botones; los topes de movimientos y tiempo se revisan en cada jugada y,
  si se pasan, se avisa una vez y la partida sigue como normal.
- `src/pwa/score.ts`: puntaje puro (cartas en fundación, bonus por ganar y por tiempo; deshacer y
  pistas restan). Se muestra en la barra si se activa en Opciones y siempre en el panel de
  victoria.
- `src/pwa/records.ts` (clave `records`): mejor puntaje por juego y desafíos superados. La
  portada los muestra en "Desafíos".

### Camino del bosque (v2)

- `src/pwa/forest-path.ts`: 15 tramos (bosque, montaña y cielo) con juego, opciones y una
  semilla fija. Las semillas salen de `tests/tools/curate-forest-path.test.ts`, que mide los
  nodos que necesita el solver para ganar cada mano y elige más difíciles a medida que el mismo
  juego se repite. Para regenerarlas:
  `CURATE_PATH=1 CURATE_LEVELS=0-4 npx vitest run curate-forest-path` (se puede partir en rangos
  y correr en paralelo) y copiar `PATH_SEEDS` al archivo.
- Progreso en la clave `path`. Cada tramo ganado abre el siguiente; "Nueva" lleva al próximo.
  El mapa (`src/ui/path-view.ts`) es un SVG con un círculo por tramo.

### Pulido (v2)

- **Repetición**: el panel de victoria tiene "Ver la repetición". Rearma una sesión desde el
  reparto con los moves guardados (`snapshot()`) y los rehace de a uno cada 200 ms. Tocar la
  mesa la corta y vuelve al panel.
- **Jugadas que no valen** (solo en práctica): `explainIllegal` (`src/engine/variants/shared/
explain.ts`) devuelve un código de motivo según las reglas de cada juego; la UI lo traduce
  (`illegal.<motivo>`). Se muestra al soltar sobre una pila equivocada y al tocar una carta sin
  destino.
- **Diario**: las últimas 30 partidas (`progress.journal`) con semilla y "Jugar otra vez", y un
  gráfico SVG de las últimas 8 semanas (`src/pwa/weekly.ts`, clave `weekly`, un año guardado)
  con el juego favorito.
- **Sonido ambiente** (`src/ui/ambient.ts`): viento (ruido filtrado), grillos y campanitas
  sintetizados con Web Audio, sin archivos. Apagado por defecto; se pausa en segundo plano.
- **Celebraciones**: estrella (por defecto), corazón (al completar El Corazón de Diana), luna
  (mano del día), aurora (desafíos y camino) y lluvia de estrellas (récord).
- **Velocidad de animación**: `data-speed` en `<html>`. "Normal" (por defecto) usa 280/480/640
  ms; "Rápida" deja los valores de 1.x (150/220/300 ms). Movimiento reducido gana siempre.
- **Palos de Spider**: opciones `oneSuit` (con 1 palo) y `redSuit`/`blackSuit` (con 2). Cambiar
  los palos no cambia el orden de los rangos, así que las semillas verificadas siguen sirviendo.
  La elección del jugador también se aplica en el camino, la mano del día y los desafíos.
- **Sonido** (2.0.1): todo pasa por un volumen general (barra en Opciones → Sonido, clave
  `volume`) y un compresor, que deja subir el nivel sin saturar. Con algún sonido activo se pide
  `navigator.audioSession.type = 'playback'` para que iOS no lo silencie con el interruptor de
  silencio. El ambiente comparte esa salida y vuelve con el primer toque tras recargar.
- **Escaleras tapadas en Spider** (2.1.0): `blockedLadders` (motor, pura) devuelve las cartas de
  escaleras del mismo palo, de dos o más, que quedaron antes del último corte. La app se la
  pasa a la mesa con `setDimmer` y la clase `is-blocked` cambia los colores por los tokens
  `*-blocked`. Opciones → Vista, clave `dimBlocked`, encendida por defecto.
- **Copias de seguridad** (2.1.0), en capas:
  - `src/pwa/backup.ts` (puro): formato del archivo (`app`, `format`, `createdAt`, `data`,
    `game`). Todo lo que entra pasa por los mismos validadores que el almacenamiento. Una clave
    nueva de progreso se agrega a `PARSERS`; un cambio incompatible sube `BACKUP_FORMAT`.
  - `src/pwa/snapshots.ts`: copias internas en IndexedDB, una por día (las 7 más nuevas y la
    última de cada uno de 6 meses), más `antes-de-restaurar`. Se hacen al abrir y al terminar
    cada partida. Al abrir, `recoverDamaged` completa las claves que faltan o no se pueden leer,
    antes de que la app lea nada.
  - `src/pwa/backup-file.ts`: hoja de compartir en pantallas táctiles, descarga en la compu.
  - Recordatorio en la portada (`shouldRemind`, clave `backup`): 10 partidas nuevas y 14 días
    desde la última copia, o una constelación nueva. "Ahora no" lo calla 7 días.
  - `navigator.storage.persist()` se pide al abrir si ya hay partidas; el navegador puede negarse.
- **Opciones y portada**: la hoja de opciones se arma en secciones `<details>` (helper `section` en
  `openSheet`); la portada agrupa sus botones en Jugar, Retos y Tu progreso, con Opciones al final.
- **Zoom por doble toque (iOS)**: `touch-action: manipulation` en toda la página, `touchend` y
  `gesturestart` cancelados en la mesa, y si igual quedó con zoom, tocar la mesa lo restablece
  reescribiendo el viewport.

### Pantalla de inicio de iOS

`src/design/splash/splash.html` ("Cartas con Diana ♥" / «Карты с Дианой ♥») se renderiza con
`node scripts/render-splash.js` en `public/splash/`: 12 tamaños de iPhone, vertical y
horizontal. El script imprime las etiquetas `<link rel="apple-touch-startup-image">` que van en
`index.html`. Si sale un iPhone con otra pantalla, se agrega a `DEVICES` y se vuelve a correr.
Las imágenes no se precachean: iOS las pide al instalar.

### Regenerar íconos

Abrir cada SVG en Chrome headless con
`chrome --headless=new --window-size=N,N --screenshot=salida.png pagina.html`, donde la página
contiene solo `<img src="icon.svg" width=N height=N>`. Tamaños: 180 (apple-touch-icon), 192, 512
y maskable 512.

## Despliegue (GitHub Pages)

`.github/workflows/deploy.yml` corre `npm run check` y `npm run build` en cada push y pull
request. En `main` publica `dist/` en GitHub Pages; las actions están fijadas por SHA.

Para activarlo:

1. Subir el repo a GitHub.
2. En **Settings → Pages → Source**, elegir **GitHub Actions**.

El build usa rutas relativas (`base: './'`), así que funciona en `usuario.github.io/repo/` sin
configurar nada más.

### Versión y commit

Al pie de **Opciones** se ve `Versión 1.0.0 · 6491d1b`: la versión de `package.json` y el commit
publicado, que enlaza al código exacto en GitHub. El workflow pasa el SHA en `VITE_COMMIT`; un
build local muestra "compilación local". Antes de publicar algo visible para quien juega, subir
la versión en `package.json` (y `package-lock.json`) con semver: parche para arreglos, menor para
funciones nuevas.

### Instalar en el iPhone

1. Abrir la URL de Pages en Safari.
2. Tocar Compartir → **Agregar a pantalla de inicio**.
3. Abrir la app desde el ícono una vez con conexión. Desde ahí funciona sin red.

## Decisiones de tooling

- **TypeScript estricto**: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax` y chequeos de código no usado.
- **Motor puro, verificado por lint**: dentro de `src/engine` ESLint prohíbe `Math.random`,
  `Date`, `window`, `document`, `crypto`, timers y almacenamiento, e impide importar de `ui`,
  `design` o `pwa`. El azar y el tiempo entran como parámetros.
- **Vite con `base: './'`**: el build usa rutas relativas y funciona en un subpath de GitHub Pages.
- **Sin dependencias de runtime.** Las de desarrollo son Vite, TypeScript, Vitest, ESLint
  (`eslint`, `@eslint/js`, `typescript-eslint`, `globals`) y Prettier.

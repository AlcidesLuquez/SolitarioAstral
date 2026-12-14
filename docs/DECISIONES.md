# Decisiones tomadas sin confirmación

Lista de decisiones que se tomaron para avanzar, con las alternativas descartadas. Cualquiera se
puede revertir: indicar cuál y se ajusta.

## Fases 1–2 (motor y Klondike)

| #   | Decisión                                                             | Alternativas                                                 |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | Semilla de 10 símbolos base32 de Crockford (50 bits), `ABCDE-FGHJK`. | Número decimal; 64 bits (13 símbolos); texto libre hasheado. |
| 2   | Klondike por defecto: robar de a 1, redeals ilimitados.              | Robar de a 3 por defecto; 3 redeals (estilo Vegas).          |
| 3   | Cualquier As abre cualquier fundación vacía.                         | Una fundación fija por palo.                                 |
| 4   | Se permite bajar cartas de la fundación al tableau.                  | Prohibirlo (más difícil).                                    |
| 5   | Redeals numéricos de 0 a 99; en la UI: sin límite, 3, 1, 0.          | Otros valores en la UI.                                      |
| 6   | Spider de 2 palos usa picas y corazones; de 1 palo, picas.           | Otro par de palos.                                           |

## Fase 3 (sistema visual)

| #   | Decisión                                                                                                    | Alternativas                                                     |
| --- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 7   | Cormorant (títulos) + Fira Sans Condensed (índices y UI), con cirílico.                                     | Cinzel (sin cirílico); otra sans legible (Inter, Source Sans 3). |
| 8   | Umbral del nivel compacto en 64px (Klondike vertical usa el compacto).                                      | 48px sugerido (índice de ~12px en Klondike vertical).            |
| 9   | Rojo cobre con contraste AA (5,8:1), no AAA.                                                                | Rojo más oscuro (AAA) pero más parecido al índigo.               |
| 10  | J/Q/K de cada palo siguen el orden de signos del prompt (p. ej. Corazones: J Cáncer, Q Escorpio, K Piscis). | Otro reparto de signos por figura.                               |

## Fase 4 (UI jugable)

| #   | Decisión                                                                                   | Alternativas                                       |
| --- | ------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| 11  | Se agregó `describeMove` y `emptyHint` al contrato del núcleo para que la UI sea genérica. | Que la UI conozca cada variante.                   |
| 12  | Después de cada move suben solas las cartas seguras (se puede apagar en Opciones).         | Apagado por defecto; solo al tocar dos veces.      |
| 13  | Deshacer revierte el move del usuario junto con sus subidas automáticas.                   | Deshacer de a un estado (también las automáticas). |
| 14  | En horizontal (alto ≤ 520px) la barra de controles va al costado derecho.                  | Siempre abajo (menos alto para las cartas).        |
| 15  | Ruso: "Код расклада" para la semilla; Klondike = «Косынка», Spider = «Паук».               | "Сид" / "Номер раздачи"; nombres en inglés.        |
| 16  | Al tocar una carta sin destino, la carta se sacude (sin mensajes).                         | No hacer nada.                                     |
| 17  | Animación de victoria básica (estrella de cinco puntas); el pulido va en la Fase 9.        | —                                                  |

## Fase 5 (FreeCell)

| #   | Decisión                                                                                                           | Alternativas                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| 18  | Celdas libres de 0 a 4 (en la UI: 4, 3, 2, 1).                                                                     | Hasta 6–8 celdas (necesita otra fila en el layout).                                                   |
| 19  | No se pueden bajar cartas de la fundación (como en el FreeCell de Windows).                                        | Permitirlo, como en Klondike.                                                                         |
| 20  | Reparto por filas: carta i a la columna i mod 8.                                                                   | Reparto por columnas. No es compatible con los números de partida de Microsoft (usan otro generador). |
| 21  | Al tocar: fundación > columna con cartas > celda > columna vacía.                                                  | Celda antes que columna con cartas.                                                                   |
| 22  | `LayoutDescriptor.fanDepth` (opcional): cada variante indica cuántos solapes planificar al dimensionar las cartas. | Calcularlo del estado en cada render (las cartas cambiarían de tamaño en medio de la partida).        |

## Fase 6 (Spider)

| #   | Decisión                                                                               | Alternativas                                                                                          |
| --- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 23  | Spider por defecto: 1 palo.                                                            | 2 o 4 palos (más difícil).                                                                            |
| 24  | Las escaleras K→A se retiran solas (también al repartir). No cuentan como move aparte. | Que el jugador las arrastre; o retirarlas como un move automático que se pueda deshacer por separado. |
| 25  | Al repartir, la carta de arriba del mazo va a la columna 0.                            | Al revés (columna 9 primero).                                                                         |
| 26  | Al tocar, entre dos columnas posibles se prefiere la del mismo palo.                   | Primera columna desde la izquierda.                                                                   |
| 27  | Spider sin opción de "4 palos con mazo de 2 colores" ni puntaje.                       | Puntaje clásico (500 − moves + 100 por escalera).                                                     |

## Fase 7 (PWA y persistencia)

| #   | Decisión                                                                                       | Alternativas                                                     |
| --- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 28  | Service worker propio (unas 60 líneas) y un plugin de Vite chico, sin dependencias.            | `vite-plugin-pwa` / Workbox (dependencias de build más pesadas). |
| 29  | Cache-first para todo; la versión nueva se activa sola (`skipWaiting`) en la próxima apertura. | Avisar "hay una versión nueva, recargar".                        |
| 30  | Guardar el registro de moves y reconstruir, no los estados completos.                          | Guardar el estado actual (sin deshacer después de reabrir).      |
| 31  | Si el guardado es inválido, se descarta en silencio y se reparte una mano nueva.               | Avisar al jugador.                                               |
| 32  | Estadísticas por variante y combinación de opciones (Klondike de a 1 y de a 3 van separadas).  | Solo por variante.                                               |
| 33  | Una partida cuenta como jugada desde el primer move; empezar otra sin ganar corta la racha.    | Contar al repartir.                                              |
| 34  | Ganar, deshacer y volver a ganar cuenta una sola victoria.                                     | —                                                                |
| 35  | Ícono: el emblema rúnico del dorso, dorado sobre la noche.                                     | Una carta o un As.                                               |
| 36  | El catálogo (`/catalog.html`) no se precachea: es una herramienta de diseño.                   | Precachearlo también.                                            |

## Fase 8 (solver y modo práctica)

| #   | Decisión                                                                                                                                                                                          | Alternativas                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 37  | Un solver genérico (best-first + podas por variante) en lugar de uno distinto por juego.                                                                                                          | Solvers especializados: A* para FreeCell, solver de Klondike con cartas ocultas, etc. |
| 38  | "Ganable" = ganable conociendo las cartas boca abajo (thoughtful).                                                                                                                                | Exigir ganable sin ver las cartas (mucho más caro, criterio poco común).              |
| 39  | "Solo manos ganables" apagado por defecto.                                                                                                                                                        | Encendido por defecto.                                                                |
| 40  | Las manos verificadas en el momento tienden a ser las que el solver resuelve rápido (más fáciles).                                                                                                | Presupuesto mayor por semilla (esperas más largas).                                   |
| 41  | Spider 2 palos: lista de semillas pre-verificadas; Spider 4 palos: sin verificación, con un aviso en Opciones.                                                                                    | Esperar más (decenas de segundos por mano); mejorar el solver de Spider (pendiente).  |
| 42  | Si en 6 s no aparece una mano verificada, se reparte una aleatoria marcada como no verificada.                                                                                                    | Seguir buscando sin límite; mostrar un error.                                         |
| 43  | Mientras se busca, la partida actual sigue jugable.                                                                                                                                               | Bloquear la mesa con un indicador de carga.                                           |
| 43b | (Confirmado por el usuario) El modo se llama "Modo práctica": es un tutorial, el juego normal es aleatorio y puede tocar una mano imposible. Las partidas verificadas llevan estadísticas aparte. | Mezclar las estadísticas; llamarlo "solo manos ganables".                             |

## Fase 9 (pulido y despliegue)

| #   | Decisión                                                                                                                                                     | Alternativas                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| 44  | La pista sale del solver (primer move de una solución); si no hay solución a tiempo, el mejor move según la heurística, con aviso.                           | Solo la heurística (más rápido, a veces engañoso).                   |
| 45  | "Completar" aparece solo cuando terminar es mecánico (todo boca arriba, columnas descendentes, mazo vacío). No hay autocompletado automático.                | Autocompletar solo, sin botón; ofrecerlo antes, usando el solver.    |
| 46  | Accesibilidad: opción "Índices grandes" (nivel compacto siempre) en lugar de un control de tamaño de carta. Las cartas ya ocupan todo el espacio disponible. | Control deslizante de tamaño (obliga a scroll en Klondike vertical). |
| 47  | Sonidos sintetizados (Web Audio), apagados por defecto.                                                                                                      | Archivos de audio grabados.                                          |
| 48  | Reloj visible apagado por defecto (el tiempo se mide igual para las estadísticas).                                                                           | Siempre visible.                                                     |
| 49  | Sin pantalla de inicio (splash) específica de iOS: iOS pide una imagen por tamaño de pantalla. Se usa el fondo del manifest.                                 | Generar las imágenes `apple-touch-startup-image` (unas 10).          |
| 50  | Workflow con check + build en cada push y PR; publica solo desde `main`. Las actions, en la última versión mayor fijada por SHA.                             | Publicar en una rama `gh-pages`.                                     |
| 51  | Se publican los sourcemaps (`sourcemap: true`), útiles para depurar; no se precachean.                                                                       | No generarlos en producción.                                         |

## Después de la fase 9 (pedidos del usuario)

| #   | Decisión                                                                                                                                                                                                                                                                  | Alternativas                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 52  | Pantalla de inicio de iOS "Cartas con Diana ♥" bilingüe (español arriba, ruso abajo) en una sola imagen: iOS elige la imagen por tamaño, no por idioma. Reemplaza la #49.                                                                                                 | Una imagen por idioma (iOS no permite elegirla); solo español.                             |
| 53  | El "<3" se dibuja como un corazón rosa (`--heart-on-night`), no como texto.                                                                                                                                                                                               | Escribir "<3" literal.                                                                     |
| 54  | 24 imágenes (12 tamaños de iPhone, vertical y horizontal), 3,6 MB en `public/splash`, sin precachear.                                                                                                                                                                     | Solo vertical (12); precachearlas (pesa en cada iPhone).                                   |
| 55  | Teclado: flechas mueven un cursor; Enter juega como un toque; Espacio levanta y suelta; Esc cancela; H pista; Ctrl+Z / Ctrl+Y. El cursor aparece con la primera tecla y se esconde al tocar la mesa.                                                                      | Atajos por número de columna; Tab entre pilas.                                             |
| 56  | La app se llama "Cartas con Diana" (en ruso «Карты с Дианой») bajo el ícono y en la pestaña. iOS puede cortar el nombre bajo el ícono a unos 12 caracteres ("Cartas con Di…").                                                                                            | Un nombre corto bajo el ícono ("Diana ♥") y el largo en la app.                            |
| 57  | (Pedido del usuario) "Cómo jugar" vive en el modo práctica: se abre sola en la primera partida de práctica de cada juego, y después desde "✦ práctica" o desde Opciones. Texto estático: objetivo, reglas, consejos y controles.                                          | Tutorial interactivo paso a paso; explicar en el momento por qué una jugada no es legal.   |
| 58  | (Pedido del usuario) Versión semver de `package.json` (arranca en 1.0.0) y commit del build al pie de Opciones, con enlace al commit en GitHub. El SHA llega por `VITE_COMMIT` desde el workflow y se valida (40 hex) antes de armar la URL.                              | Leer el commit con `git` desde `vite.config.ts` (necesita tipos de Node); solo la versión. |
| 59  | (Pedido del usuario) Portada al abrir la app: continuar, nueva partida por juego, Opciones y Estadísticas. No aparece al volver del segundo plano, solo al abrir.                                                                                                         | Mostrarla solo sin partida guardada; una pantalla de título que se cierra con un toque.    |
| 60  | (Pedido del usuario) Las estadísticas salen de Opciones y viven solo en la portada, sumadas por juego (las opciones se juntan; la práctica va aparte). Opciones tiene un enlace a la portada. Se dejó de mostrar la racha actual: sumada entre opciones no tiene sentido. | Seguir mostrándolas por combinación de opciones.                                           |
| 61  | (Pedido del usuario) Tiempo total jugado por juego y en total, en horas y minutos. Cuenta todas las partidas, ganadas o no, con el mismo reloj de la partida (pausado en segundo plano).                                                                                  | Contar solo el tiempo de las partidas ganadas; mostrar la hora del día.                    |

## Versión 2.0 (rama `v2.0`)

| #   | Decisión                                                                                                                                                                                                                                                                                                        | Alternativas                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 62  | (Pedido del usuario) La 2.0 se hace en la rama `v2.0`, una fase por vez, según [PLAN-V2.md](PLAN-V2.md). `main` sigue publicando la 1.x.                                                                                                                                                                        | Publicar cada fase en `main` a medida que sale.                                             |
| 63  | Progreso y logros en una clave nueva (`progress`), sin tocar la forma de las claves de la 1.x: no hace falta migrar.                                                                                                                                                                                            | Subir el prefijo a `solitario:v2:` y migrar.                                                |
| 64  | 25 logros en 4 constelaciones; 4 son secretos. Los acumulativos salen de las estadísticas (cuentan lo de la 1.x); los de destreza, de la partida ganada.                                                                                                                                                        | Logros solo desde la 2.0; logros por puntaje.                                               |
| 65  | Se cuentan deshacer y pistas por partida; una pista cuenta cuando se muestra en la mesa.                                                                                                                                                                                                                        | Contar el toque al botón aunque no haya pista.                                              |
| 66  | Las constelaciones son figuras originales en un lienzo de 100 × 64 (semilla, raíces, rama, luna), no constelaciones reales. Un test exige una estrella por logro, todas unidas y separadas lo suficiente para tocarlas.                                                                                         | Usar constelaciones reales; una grilla de medallas.                                         |
| 67  | Las estrellas son elementos SVG con `role="button"` y `tabindex`, con un área táctil invisible de radio 7 (unos 50 px en el iPhone).                                                                                                                                                                            | Una lista de botones aparte del dibujo.                                                     |
| 68  | La celebración de constelación completa es una capa sobre la mesa que se desvanece sola en 4 s (o con un toque); no bloquea el juego.                                                                                                                                                                           | Un panel que hay que cerrar.                                                                |
| 69  | (Pedido del usuario) Fondo vivo: el cielo arranca sin constelaciones y las de los logros se encienden y se unen a medida que se consiguen. Se sacaron las líneas fijas del mosaico de estrellas.                                                                                                                | Mantener las constelaciones decorativas fijas; mostrar el cielo solo en la vista de logros. |
| 70  | Las pantallas de inicio de iOS todavía tienen las líneas viejas (muy tenues): se regeneran una sola vez al cerrar la 2.0, para no sumar 3,6 MB de imágenes en cada fase.                                                                                                                                        | Regenerarlas ahora.                                                                         |
| 71  | (Pedido del usuario) Quinta constelación, «El Corazón de Diana», con forma de corazón: la primera del cielo y la primera en completarse jugando normal (8 logros de primeros pasos). «Primera victoria» pasa de la Semilla al Corazón; la Semilla queda con las primeras victorias de cada juego y la práctica. | Reemplazar una constelación existente por el corazón.                                       |
| 72  | La mano del día sale de la fecha local y el juego, sin servidor: cada uno la recibe a medianoche de su huso horario.                                                                                                                                                                                            | Fecha UTC (la misma mano en el mismo instante, pero cambia a media tarde en América).       |
| 73  | La mano del día se juega con las opciones por defecto (Klondike de a 1, Spider de 1 palo), así es la misma para todos; no se verifica que sea ganable.                                                                                                                                                          | Usar las opciones del jugador; buscar una ganable (necesitaría el solver al abrir).         |
| 74  | La Luna pasa a ser la constelación de la mano del día (5 logros) y sus logros curiosos se mudan a una sexta, El Búho.                                                                                                                                                                                           | Agregar los logros del día a otra constelación.                                             |
| 75  | Días de luna llena y nueva por Meeus en UTC: un solo día por evento e igual para todos. La fase dibujada usa el mes medio.                                                                                                                                                                                      | Solo mes medio (puede errar el día del evento).                                             |
| 76  | Compartir manda solo texto (día, juego, movimientos, tiempo), sin enlaces ni datos del jugador.                                                                                                                                                                                                                 | Incluir un enlace con la semilla.                                                           |

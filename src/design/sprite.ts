/**
 * Sprite SVG compartido: cada pieza del arte se define UNA vez como `<symbol>` y las cartas la
 * referencian con `<use>`. Todo el arte es original. Los colores salen de clases que
 * `card.css` resuelve con design tokens: no hay colores fijos acá.
 *
 * Convenciones de clases:
 *   s-fill (color del palo, currentColor) · s-detail (nervaduras/facetas en color pergamino)
 *   s-gold / s-gold-line · s-night · s-star · s-orn (orla vegetal) · s-line (líneas de constelación)
 */
import { COLLECTIBLES_SVG } from './collectibles-sprite';

/* ---------- Palos ---------- */

// Agua (corazones): dos hojas cuyas puntas se unen abajo, con nervaduras.
const HEART =
  'M50 92 C30 77 6 58 7 35 C8 17 23 8 37 11 C44 13 48 18 50 24 C52 18 56 13 63 11 C77 8 92 17 93 35 C94 58 70 77 50 92 Z';
// Tierra (diamantes): cristal con lados apenas cóncavos.
const DIAMOND = 'M50 3 Q63 33 88 50 Q63 67 50 97 Q37 67 12 50 Q37 33 50 3 Z';
// Fuego (tréboles): trébol trilobulado con tallo.
const CLUB_SHAPE =
  '<g class="s-fill"><circle cx="50" cy="28" r="19"/><circle cx="29" cy="58" r="19"/><circle cx="71" cy="58" r="19"/><circle cx="50" cy="52" r="12"/><path d="M47 60 Q47 82 34 95 L66 95 Q53 82 53 60 Z"/></g>';
// Aire (picas): hoja lanceolada / pluma con forma de pica.
const SPADE =
  'M50 4 C60 21 90 37 91 60 C92 77 72 85 56 73 Q57 86 66 96 L34 96 Q43 86 44 73 C28 85 8 77 9 60 C10 37 40 21 50 4 Z';

const SUITS_SVG = `
<symbol id="suit-hearts-solid" viewBox="0 0 100 100"><path class="s-fill" d="${HEART}"/></symbol>
<symbol id="suit-hearts" viewBox="0 0 100 100">
  <path class="s-fill" d="${HEART}"/>
  <g class="s-detail">
    <path d="M50 86 L50 30"/>
    <path d="M47 80 C34 66 22 50 20 30"/>
    <path d="M53 80 C66 66 78 50 80 30"/>
    <path d="M37 64 L24 58 M31 52 L19 46 M63 64 L76 58 M69 52 L81 46"/>
  </g>
</symbol>
<symbol id="suit-diamonds-solid" viewBox="0 0 100 100"><path class="s-fill" d="${DIAMOND}"/></symbol>
<symbol id="suit-diamonds" viewBox="0 0 100 100">
  <path class="s-fill" d="${DIAMOND}"/>
  <g class="s-detail">
    <path d="M50 27 L67 50 L50 73 L33 50 Z"/>
    <path d="M50 8 L50 27 M50 73 L50 92 M17 50 L33 50 M67 50 L83 50"/>
  </g>
</symbol>
<symbol id="suit-clubs-solid" viewBox="0 0 100 100">${CLUB_SHAPE}</symbol>
<symbol id="suit-clubs" viewBox="0 0 100 100">
  ${CLUB_SHAPE}
  <g class="s-detail">
    <path d="M50 64 C43 58 45 50 50 43 C51 49 56 50 55 56 C58 54 58 51 58 49 C62 55 58 63 50 64 Z" class="s-detail-fill"/>
    <circle cx="50" cy="26" r="2.6" class="s-detail-fill"/>
    <circle cx="28" cy="58" r="2.6" class="s-detail-fill"/>
    <circle cx="72" cy="58" r="2.6" class="s-detail-fill"/>
  </g>
</symbol>
<symbol id="suit-spades-solid" viewBox="0 0 100 100"><path class="s-fill" d="${SPADE}"/></symbol>
<symbol id="suit-spades" viewBox="0 0 100 100">
  <path class="s-fill" d="${SPADE}"/>
  <g class="s-detail">
    <path d="M50 14 L50 78"/>
    <path d="M50 28 L39 38 M50 28 L61 38 M50 40 L33 52 M50 40 L67 52 M50 53 L30 64 M50 53 L70 64"/>
  </g>
</symbol>`;

/* ---------- Detalles celestes y runas ---------- */

const CELESTIAL_SVG = `
<symbol id="sparkle" viewBox="-5 -5 10 10">
  <path d="M0 -5 Q0.7 -0.7 5 0 Q0.7 0.7 0 5 Q-0.7 0.7 -5 0 Q-0.7 -0.7 0 -5 Z"/>
</symbol>
<symbol id="rune-foundation" viewBox="0 0 20 30"><path d="M10 3 L10 27 M10 3 L4 12 M10 3 L16 12 M5 19 L15 19"/></symbol>
<symbol id="rune-king" viewBox="0 0 20 30"><path d="M5 3 L5 27 M15 3 L15 27 M5 15 L15 7 M5 15 L15 23"/></symbol>
<symbol id="rune-any" viewBox="0 0 20 30"><path d="M10 3 L10 27 M4 9 L16 21 M16 9 L4 21"/></symbol>
<symbol id="rune-stock" viewBox="0 0 30 30"><path d="M15 4 A11 11 0 1 1 5.5 9.5 M5.5 3.5 L5.5 9.5 L11.5 9.5"/></symbol>
<symbol id="rune-cell" viewBox="0 0 20 30"><path d="M4 6 L16 6 L16 24 L4 24 Z M10 6 L10 24"/></symbol>`;

/* ---------- Orla vegetal (cartas numéricas) y marco de figuras ---------- */

// Marco del campo de pips: x 22..78, y 8..132 en coordenadas de carta.
const FRAME =
  'M28 8 L72 8 Q78 8 78 14 L78 126 Q78 132 72 132 L28 132 Q22 132 22 126 L22 14 Q22 8 28 8 Z';
const LEAF = 'M0 0 C2 -3 6 -3 8 0 C6 3 2 3 0 0 Z';

const ORNAMENT_SVG = `
<symbol id="leaf" viewBox="0 -3 8 6"><path d="${LEAF}"/></symbol>
<symbol id="orla" viewBox="0 0 100 140">
  <path class="s-orn-line" d="${FRAME}"/>
  <g class="s-orn-fill">
    <use href="#leaf" x="22" y="63" width="8" height="6" transform="rotate(-35 22 66)"/>
    <use href="#leaf" x="22" y="71" width="8" height="6" transform="rotate(35 22 74)"/>
    <use href="#leaf" x="70" y="63" width="8" height="6" transform="rotate(215 78 66) translate(8 0)"/>
    <use href="#leaf" x="70" y="71" width="8" height="6" transform="rotate(145 78 74) translate(8 0)"/>
  </g>
  <path class="s-orn-line" d="M26 12 q4 0 4 4 q0 3 -3 3 M74 128 q-4 0 -4 -4 q0 -3 3 -3"/>
  <use href="#sparkle" class="s-gold" x="46.5" y="4.5" width="7" height="7"/>
  <use href="#sparkle" class="s-gold" x="46.5" y="128.5" width="7" height="7"/>
</symbol>
<symbol id="frame-face" viewBox="0 0 100 140">
  <path class="s-gold-line" d="${FRAME}"/>
  <path class="s-gold-line s-thin" d="M30 11 L70 11 Q75 11 75 16 L75 124 Q75 129 70 129 L30 129 Q25 129 25 124 L25 16 Q25 11 30 11 Z"/>
  <use href="#sparkle" class="s-gold" x="46.5" y="4.5" width="7" height="7"/>
  <use href="#sparkle" class="s-gold" x="46.5" y="128.5" width="7" height="7"/>
</symbol>`;

/* ---------- Emblemas de los Ases ---------- */

const ACES_SVG = `
<symbol id="ace-water" viewBox="0 0 100 100">
  <path class="s-gold" d="M50 6 A40 40 0 1 0 90 46 A32 32 0 1 1 50 6 Z"/>
  <use href="#suit-hearts" x="31" y="30" width="38" height="38"/>
  <path class="s-fill-line" d="M18 80 q8 -6 16 0 t16 0 t16 0 t16 0 M26 89 q6 -5 12 0 t12 0 t12 0 t12 0"/>
  <use href="#sparkle" class="s-gold" x="70" y="12" width="9" height="9"/>
  <use href="#sparkle" class="s-gold" x="84" y="26" width="6" height="6"/>
</symbol>
<symbol id="ace-earth" viewBox="0 0 100 100">
  <g class="s-gold">
    <circle cx="50" cy="26" r="17"/><circle cx="31" cy="37" r="13"/><circle cx="69" cy="37" r="13"/>
  </g>
  <path class="s-fill" d="M46 44 L54 44 L55 74 Q56 82 66 90 L60 91 Q52 84 50 80 Q48 84 40 91 L34 90 Q44 82 45 74 Z"/>
  <path class="s-fill-line" d="M22 92 L78 92"/>
  <use href="#suit-diamonds" x="36" y="16" width="28" height="28"/>
  <use href="#sparkle" class="s-gold" x="12" y="10" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="80" y="10" width="8" height="8"/>
</symbol>
<symbol id="ace-fire" viewBox="0 0 100 100">
  <g class="s-gold">
    <circle cx="50" cy="50" r="27"/>
    <path d="M50 2 L54 18 L46 18 Z M50 98 L54 82 L46 82 Z M2 50 L18 46 L18 54 Z M98 50 L82 46 L82 54 Z
             M16 16 L29 25 L25 29 Z M84 16 L75 25 L71 21 Z M16 84 L25 71 L29 75 Z M84 84 L71 75 L75 71 Z"/>
  </g>
  <circle class="s-face" cx="50" cy="50" r="22"/>
  <use href="#suit-clubs" x="31" y="31" width="38" height="38"/>
</symbol>
<symbol id="ace-air" viewBox="0 0 100 100">
  <path class="s-gold" d="M50 2 L58 38 L94 30 L62 50 L94 70 L58 62 L50 98 L42 62 L6 70 L38 50 L6 30 L42 38 Z"/>
  <circle class="s-face" cx="50" cy="50" r="19"/>
  <use href="#suit-spades" x="34" y="34" width="32" height="32"/>
  <circle class="s-gold-line s-thin s-dotted" cx="50" cy="50" r="44"/>
  <use href="#sparkle" class="s-gold" x="80" y="10" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="12" y="82" width="8" height="8"/>
</symbol>`;

/* ---------- Figuras: medallón, atributos y constelaciones ---------- */

const FACES_SVG = `
<symbol id="medallion" viewBox="0 0 100 100">
  <circle class="s-night" cx="50" cy="50" r="47"/>
  <circle class="s-gold-line" cx="50" cy="50" r="47"/>
  <circle class="s-gold-line s-thin s-dotted" cx="50" cy="50" r="41"/>
</symbol>
<symbol id="attr-antlers" viewBox="0 0 100 50">
  <g class="s-gold-line s-bold">
    <path d="M30 46 L70 46"/>
    <path d="M40 46 C36 34 30 26 22 18 M33 30 C27 30 21 28 16 24 M27 22 C27 16 26 10 23 5"/>
    <path d="M60 46 C64 34 70 26 78 18 M67 30 C73 30 79 28 84 24 M73 22 C73 16 74 10 77 5"/>
  </g>
  <use href="#sparkle" class="s-gold" x="45" y="24" width="10" height="10"/>
</symbol>
<symbol id="attr-tiara" viewBox="0 0 100 50">
  <path class="s-gold-line s-bold" d="M28 46 Q50 38 72 46"/>
  <path class="s-gold" d="M38 10 A16 16 0 1 0 62 10 A13 13 0 1 1 38 10 Z"/>
  <use href="#sparkle" class="s-gold" x="20" y="28" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="72" y="28" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="46" y="2" width="8" height="8"/>
</symbol>
<symbol id="attr-sprig" viewBox="0 0 100 50">
  <path class="s-gold-line s-bold" d="M30 46 L70 46 M50 46 L50 12"/>
  <g class="s-gold">
    <use href="#leaf" x="50" y="22" width="16" height="12" transform="rotate(-40 50 28)"/>
    <use href="#leaf" x="34" y="22" width="16" height="12" transform="rotate(220 50 28) translate(16 0)"/>
    <use href="#leaf" x="50" y="34" width="14" height="10" transform="rotate(-25 50 39)"/>
    <use href="#leaf" x="36" y="34" width="14" height="10" transform="rotate(205 50 39) translate(14 0)"/>
  </g>
  <use href="#sparkle" class="s-gold" x="45" y="2" width="10" height="10"/>
</symbol>
<symbol id="attr-staff" viewBox="0 0 100 140">
  <path class="s-gold-line s-bold" d="M30 122 L72 26"/>
  <g class="s-gold">
    <use href="#leaf" x="72" y="20" width="10" height="7" transform="rotate(-60 72 26)"/>
    <use href="#leaf" x="64" y="40" width="9" height="6" transform="rotate(-10 64 43)"/>
  </g>
</symbol>`;

/** Constelaciones zodiacales estilizadas: estrellas y trazos en un cuadro de 100 × 100. */
const CONSTELLATIONS: Readonly<Record<string, { stars: string; lines: string }>> = {
  aries: { stars: '20,58 44,46 62,47 78,58', lines: 'M20 58 L44 46 L62 47 L78 58' },
  taurus: {
    stars: '50,62 40,52 32,42 56,52 63,42 16,26 82,22',
    lines: 'M32 42 L40 52 L50 62 L56 52 L63 42 M32 42 L16 26 M63 42 L82 22',
  },
  gemini: {
    stars: '32,18 33,46 26,78 58,20 60,48 66,80 40,62 52,64',
    lines: 'M32 18 L33 46 L26 78 M58 20 L60 48 L66 80 M32 18 L58 20 M33 46 L40 62 M60 48 L52 64',
  },
  cancer: { stars: '50,50 50,22 28,78 74,74', lines: 'M50 22 L50 50 L28 78 M50 50 L74 74' },
  leo: {
    stars: '38,62 36,46 42,34 52,28 61,33 66,50 84,62 64,40',
    lines: 'M38 62 L36 46 L42 34 L52 28 L61 33 M38 62 L66 50 L84 62 L64 40 L36 46',
  },
  virgo: {
    stars: '18,32 34,40 50,44 66,38 82,28 48,64 40,84 64,76',
    lines: 'M18 32 L34 40 L50 44 L66 38 L82 28 M50 44 L48 64 L40 84 M48 64 L64 76',
  },
  libra: {
    stars: '50,18 30,44 70,44 24,72 76,74',
    lines: 'M50 18 L30 44 L70 44 Z M30 44 L24 72 M70 44 L76 74',
  },
  scorpio: {
    stars: '18,26 26,16 32,34 40,44 46,58 50,70 60,80 74,78 82,68 76,58',
    lines: 'M18 26 L32 34 M26 16 L32 34 L40 44 L46 58 L50 70 L60 80 L74 78 L82 68 L76 58',
  },
  sagittarius: {
    stars: '26,42 44,34 56,44 72,38 78,56 62,66 40,64 28,56',
    lines: 'M26 42 L44 34 L56 44 L72 38 L78 56 L62 66 L40 64 L28 56 Z M44 34 L40 64 M56 44 L62 66',
  },
  capricorn: {
    stars: '18,32 40,52 62,72 84,36 62,44',
    lines: 'M18 32 L40 52 L62 72 L84 36 L62 44 L18 32',
  },
  aquarius: {
    stars: '16,28 32,40 46,32 58,46 50,60 64,70 78,60 86,76',
    lines: 'M16 28 L32 40 L46 32 L58 46 L50 60 L64 70 L78 60 L86 76',
  },
  pisces: {
    stars: '74,82 46,72 26,62 16,52 22,44 30,50 64,52 56,28 50,18 58,12 64,20',
    lines:
      'M26 62 L46 72 L74 82 L64 52 L56 28 M26 62 L16 52 L22 44 L30 50 L26 62 M56 28 L50 18 L58 12 L64 20 L56 28',
  },
};

function constellationSymbol(name: string, data: { stars: string; lines: string }): string {
  const stars = data.stars
    .split(' ')
    .map((pair, i) => {
      const [x, y] = pair.split(',');
      // La primera estrella es la principal: un poco más grande.
      const r = i === 0 ? 3.6 : 2.6;
      return `<circle cx="${x ?? '0'}" cy="${y ?? '0'}" r="${String(r)}"/>`;
    })
    .join('');
  return `<symbol id="const-${name}" viewBox="0 0 100 100"><path class="s-line" d="${data.lines}"/><g class="s-star">${stars}</g></symbol>`;
}

const CONSTELLATIONS_SVG = Object.entries(CONSTELLATIONS)
  .map(([name, data]) => constellationSymbol(name, data))
  .join('');

/* ---------- Reverso: árbol del mundo que se funde en una constelación ---------- */

// Un cuarto del árbol (arriba a la derecha del centro 50,70); se espeja en X y en Y.
const TREE_QUARTER = `
<symbol id="tree-quarter" viewBox="0 0 100 140" overflow="visible">
  <path class="s-gold" d="M50 70 L53 70 L53 58 Q52.5 55 50 52 Z"/>
  <g class="s-gold-line s-branch">
    <path d="M50 52 L50 24"/>
    <path d="M51.5 56 C56 50 62 46 71 44"/>
    <path d="M50.5 50 C52 44 55 37 60 31"/>
    <path d="M61 47.5 C64 41 70 35 79 31"/>
    <path d="M52.5 62 C60 61 70 60 82 54"/>
  </g>
  <g class="s-gold">
    <use href="#leaf" x="56" y="47" width="6" height="4.5" transform="rotate(-50 56 49)"/>
    <use href="#leaf" x="66" y="56" width="6" height="4.5" transform="rotate(-80 66 58)"/>
    <use href="#leaf" x="53" y="38" width="5" height="4" transform="rotate(-100 53 40)"/>
    <use href="#leaf" x="70" y="36" width="5" height="4" transform="rotate(-70 70 38)"/>
  </g>
  <path class="s-line s-line-back" d="M50 20 L60 29 L80 29 L72 42 L84 52"/>
  <g class="s-star">
    <use href="#sparkle" x="46" y="16" width="8" height="8"/>
    <circle cx="60" cy="29" r="1.5"/><circle cx="80" cy="29" r="1.8"/>
    <circle cx="72" cy="42" r="1.4"/><circle cx="84" cy="52" r="1.6"/>
  </g>
</symbol>`;

const BACK_STARS = [
  [14, 22, 0.9],
  [24, 16, 0.6],
  [86, 18, 0.8],
  [20, 40, 0.5],
  [88, 92, 0.7],
  [12, 104, 0.8],
  [30, 120, 0.6],
  [76, 124, 0.9],
  [90, 64, 0.5],
  [10, 72, 0.6],
]
  .map(([x, y, r]) => `<circle cx="${String(x)}" cy="${String(y)}" r="${String(r)}"/>`)
  .join('');

const BACK_SVG = `
${TREE_QUARTER}
<symbol id="back-full" viewBox="0 0 100 140">
  <rect class="s-night-deep" x="0" y="0" width="100" height="140" rx="7"/>
  <rect class="s-night" x="5" y="5" width="90" height="130" rx="5"/>
  <rect class="s-gold-line" x="5" y="5" width="90" height="130" rx="5"/>
  <rect class="s-gold-line s-thin" x="8.5" y="8.5" width="83" height="123" rx="3.5"/>
  <g class="s-star s-faint">${BACK_STARS}</g>
  <circle class="s-gold-line s-thin s-dotted" cx="50" cy="70" r="40"/>
  <use href="#tree-quarter"/>
  <use href="#tree-quarter" transform="translate(100 0) scale(-1 1)"/>
  <use href="#tree-quarter" transform="translate(0 140) scale(1 -1)"/>
  <use href="#tree-quarter" transform="translate(100 140) scale(-1 -1)"/>
  <use href="#sparkle" class="s-gold" x="4" y="4" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="88" y="4" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="4" y="128" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="88" y="128" width="8" height="8"/>
</symbol>
<symbol id="back-compact" viewBox="0 0 100 140">
  <rect class="s-night-deep" x="0" y="0" width="100" height="140" rx="7"/>
  <rect class="s-night" x="7" y="7" width="86" height="126" rx="6"/>
  <rect class="s-gold-line s-bold" x="7" y="7" width="86" height="126" rx="6"/>
  <path class="s-gold-line s-bold" d="M50 40 L50 100 M50 58 L34 44 M50 58 L66 44 M50 82 L34 96 M50 82 L66 96"/>
  <use href="#sparkle" class="s-gold" x="38" y="58" width="24" height="24"/>
</symbol>`;

/** Marcado completo del sprite. Es una constante del código: no contiene datos externos. */
export const SPRITE_MARKUP = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${SUITS_SVG}${CELESTIAL_SVG}${ORNAMENT_SVG}${ACES_SVG}${FACES_SVG}${CONSTELLATIONS_SVG}${BACK_SVG}${COLLECTIBLES_SVG}</defs></svg>`;

export const SPRITE_ID = 'solitario-sprite';

/** Inserta el sprite en el documento una sola vez. */
export function ensureSprite(doc: Document): void {
  if (doc.getElementById(SPRITE_ID)) return;
  // Se parsea como SVG (no como HTML) y se importa el nodo: el marcado es una constante propia.
  const parsed = new DOMParser().parseFromString(SPRITE_MARKUP, 'image/svg+xml');
  const svg = doc.importNode(parsed.documentElement, true);
  svg.id = SPRITE_ID;
  doc.body.prepend(svg);
}

/** Ids de constelación por palo y figura (J, Q, K), según la correspondencia elemental. */
export const FACE_SIGNS = {
  hearts: ['cancer', 'scorpio', 'pisces'],
  diamonds: ['taurus', 'virgo', 'capricorn'],
  clubs: ['aries', 'leo', 'sagittarius'],
  spades: ['gemini', 'libra', 'aquarius'],
} as const;

export const CONSTELLATION_IDS = Object.keys(CONSTELLATIONS);

/**
 * Arte de los coleccionables (v2): reversos y orlas para las figuras. Arte original, en las mismas
 * clases del sprite (`s-gold`, `s-night`, `s-star`…): cada reverso cambia los colores con
 * variables CSS en `.card--back-<id>` (card.css), que llegan dentro de los `<use>`.
 * Todo es marcado constante: no lleva datos externos.
 */

const n = (v: number): string => (Math.round(v * 100) / 100).toString();

/** Contorno cerrado que pasa por los puntos (segmentos rectos; con muchos puntos se ve curvo). */
function polygon(points: readonly (readonly [number, number])[]): string {
  return `${points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join(' ')} Z`;
}

/** Hoja de roble: nervio central vertical con lóbulos redondeados a los dos lados. */
function oakLeaf(cx: number, top: number, length: number, width: number): string {
  const side: [number, number][] = [];
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(Math.PI * t) ** 0.7;
    const lobes = 0.62 + 0.38 * Math.abs(Math.sin(t * Math.PI * 3.5));
    side.push([cx + width * envelope * lobes, top + length * t]);
  }
  const other = side.map(([x, y]): [number, number] => [2 * cx - x, y]).reverse();
  return polygon([...side, ...other]);
}

/** Copo de nieve de seis brazos con ramitas. */
function snowflake(cx: number, cy: number, r: number): string {
  const parts: string[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    parts.push(`M${n(cx)} ${n(cy)} L${n(cx + ux * r)} ${n(cy + uy * r)}`);
    for (const [at, len] of [
      [0.45, 0.28],
      [0.72, 0.2],
    ] as const) {
      const bx = cx + ux * r * at;
      const by = cy + uy * r * at;
      for (const turn of [Math.PI / 3, -Math.PI / 3]) {
        const b = a + turn;
        parts.push(
          `M${n(bx)} ${n(by)} L${n(bx + Math.cos(b) * r * len)} ${n(by + Math.sin(b) * r * len)}`,
        );
      }
    }
  }
  return parts.join(' ');
}

/** Rayos alrededor de un círculo, alternando largos y cortos. */
function rays(cx: number, cy: number, inner: number, long: number, short: number, count: number) {
  const parts: string[] = [];
  for (let k = 0; k < count; k++) {
    const a = (k * 2 * Math.PI) / count;
    const outer = k % 2 === 0 ? long : short;
    parts.push(
      `M${n(cx + Math.cos(a) * inner)} ${n(cy + Math.sin(a) * inner)} L${n(cx + Math.cos(a) * outer)} ${n(cy + Math.sin(a) * outer)}`,
    );
  }
  return parts.join(' ');
}

/** Flor de cinco pétalos (pétalos como elipses rotadas). */
function blossom(cx: number, cy: number, r: number): string {
  const petals: string[] = [];
  for (let k = 0; k < 5; k++) {
    const deg = k * 72;
    petals.push(
      `<ellipse cx="${n(cx)}" cy="${n(cy - r * 0.55)}" rx="${n(r * 0.36)}" ry="${n(r * 0.55)}" transform="rotate(${String(deg)} ${n(cx)} ${n(cy)})"/>`,
    );
  }
  return `<g class="s-gold">${petals.join('')}</g><circle class="s-night-deep" cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.22)}"/>`;
}

/** Onda horizontal suave (para la aurora). */
function wave(y: number, amp: number, phase: number, period: number): string {
  const pts: string[] = [];
  for (let x = 14; x <= 86; x += 2) {
    const yy = y + amp * Math.sin((x / period) * 2 * Math.PI + phase);
    pts.push(`${x === 14 ? 'M' : 'L'}${n(x)} ${n(yy)}`);
  }
  return pts.join(' ');
}

/** Rama colgante de sauce: curva que cae desde arriba, con hojitas a lo largo. */
function willowStrand(x0: number, y0: number, dx: number, length: number): string {
  const c1x = x0 + dx;
  const endX = x0 + dx * 1.2;
  const endY = y0 + length;
  const path = `<path class="s-gold-line s-thin" d="M${n(x0)} ${n(y0)} Q${n(c1x)} ${n(y0 + 6)} ${n(endX)} ${n(endY)}"/>`;
  const leaves: string[] = [];
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    // Punto de la curva cuadrática.
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * c1x + t * t * endX;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * (y0 + 6) + t * t * endY;
    const side = i % 2 === 0 ? 1 : -1;
    leaves.push(
      `<use href="#leaf" x="${n(x)}" y="${n(y - 1.6)}" width="5.4" height="3.2" transform="rotate(${String(90 + side * 55)} ${n(x)} ${n(y)})"/>`,
    );
  }
  return `${path}<g class="s-gold">${leaves.join('')}</g>`;
}

const BACK_STARS = [
  [16, 20, 0.8],
  [84, 18, 0.7],
  [12, 64, 0.5],
  [90, 76, 0.6],
  [18, 118, 0.7],
  [82, 122, 0.8],
  [30, 30, 0.4],
  [70, 112, 0.4],
]
  .map(([x, y, r]) => `<circle cx="${String(x)}" cy="${String(y)}" r="${String(r)}"/>`)
  .join('');

/** Marco común a los reversos nuevos (el clásico es `back-full`, en sprite.ts). */
const BACK_BASE = `
<symbol id="back-base" viewBox="0 0 100 140">
  <rect class="s-night-deep" x="0" y="0" width="100" height="140" rx="7"/>
  <rect class="s-night" x="5" y="5" width="90" height="130" rx="5"/>
  <rect class="s-gold-line" x="5" y="5" width="90" height="130" rx="5"/>
  <rect class="s-gold-line s-thin" x="8.5" y="8.5" width="83" height="123" rx="3.5"/>
  <g class="s-star s-faint">${BACK_STARS}</g>
  <use href="#sparkle" class="s-gold" x="4" y="4" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="88" y="4" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="4" y="128" width="8" height="8"/>
  <use href="#sparkle" class="s-gold" x="88" y="128" width="8" height="8"/>
</symbol>`;

const MOTIFS: Readonly<Record<string, string>> = {
  oak: `
  <path class="s-gold" d="${oakLeaf(50, 26, 78, 20)}"/>
  <path class="s-night-line" d="M50 30 L50 104 M50 48 L62 42 M50 48 L38 42 M50 66 L64 60 M50 66 L36 60 M50 84 L60 80 M50 84 L40 80"/>
  <path class="s-gold-line" d="M50 104 L50 114"/>
  <g class="s-gold">
    <ellipse cx="30" cy="112" rx="5" ry="6.5"/><ellipse cx="70" cy="112" rx="5" ry="6.5"/>
  </g>
  <g class="s-gold-line s-thin">
    <path d="M24.5 108 Q30 103 35.5 108"/><path d="M64.5 108 Q70 103 75.5 108"/>
  </g>`,
  willow: `
  <path class="s-gold-line" d="M20 22 Q50 14 80 22"/>
  ${willowStrand(30, 20, -6, 92)}
  ${willowStrand(40, 18, -2, 104)}
  ${willowStrand(50, 17, 1, 110)}
  ${willowStrand(60, 18, 3, 102)}
  ${willowStrand(70, 20, 7, 90)}
  <use href="#sparkle" class="s-star" x="45" y="64" width="10" height="10"/>`,
  aurora: `
  <g fill="none" stroke-linecap="round">
    <path class="s-aurora-a" d="${wave(46, 6, 0, 60)}"/>
    <path class="s-aurora-b" d="${wave(62, 7, 1.4, 52)}"/>
    <path class="s-aurora-a s-aurora-thin" d="${wave(78, 5, 2.6, 46)}"/>
  </g>
  <path class="s-gold-line" d="M10 112 L26 100 L38 108 L52 94 L66 106 L78 98 L90 110 L90 131 L10 131 Z"/>
  <use href="#sparkle" class="s-star" x="20" y="26" width="7" height="7"/>
  <use href="#sparkle" class="s-star" x="70" y="30" width="5" height="5"/>`,
  eclipse: `
  <path class="s-gold-line s-thin" d="${rays(50, 70, 27, 42, 34, 32)}"/>
  <circle class="s-gold" cx="50" cy="70" r="26"/>
  <circle class="s-night-deep" cx="51.5" cy="69" r="24.5"/>
  <use href="#sparkle" class="s-star" x="20.5" y="76.5" width="9" height="9"/>
  <circle class="s-gold-line s-thin s-dotted" cx="50" cy="70" r="44"/>`,
  spring: `
  <path class="s-gold-line s-branch" d="M18 118 C34 100 40 80 50 62 C58 48 70 36 84 26"/>
  <path class="s-gold-line s-thin" d="M42 84 C34 80 28 72 26 62 M60 50 C68 54 74 62 76 72"/>
  ${blossom(50, 62, 14)}
  ${blossom(27, 60, 9)}
  ${blossom(76, 74, 9)}
  ${blossom(82, 28, 7)}
  <g class="s-gold">
    <use href="#leaf" x="32" y="96" width="9" height="6" transform="rotate(-40 32 99)"/>
    <use href="#leaf" x="64" y="40" width="9" height="6" transform="rotate(-20 64 43)"/>
  </g>`,
  summer: `
  <path class="s-gold-line" d="${rays(50, 66, 22, 38, 30, 16)}"/>
  <circle class="s-gold" cx="50" cy="66" r="18"/>
  <circle class="s-night-line" cx="50" cy="66" r="12"/>
  <g class="s-gold-line s-thin">
    <path d="M14 116 Q32 106 50 116 T86 116"/><path d="M14 124 Q32 114 50 124 T86 124"/>
  </g>`,
  autumn: `
  <path class="s-gold-line s-thin s-dotted" d="M16 30 C40 40 30 60 52 66 C74 72 66 96 86 110"/>
  <g class="s-gold">
    <path d="${oakLeaf(30, 30, 26, 8)}" transform="rotate(-30 30 43)"/>
    <path d="${oakLeaf(62, 46, 30, 9)}" transform="rotate(35 62 61)"/>
    <path d="${oakLeaf(42, 78, 24, 7)}" transform="rotate(-70 42 90)"/>
    <path d="${oakLeaf(72, 96, 22, 7)}" transform="rotate(20 72 107)"/>
  </g>`,
  winter: `
  <path class="s-gold-line" d="${snowflake(50, 68, 30)}"/>
  <circle class="s-gold" cx="50" cy="68" r="3.5"/>
  <path class="s-gold-line s-thin" d="${snowflake(22, 28, 8)} ${snowflake(80, 112, 8)}"/>`,
};

const BACKS_SVG = Object.entries(MOTIFS)
  .map(
    ([id, motif]) => `
<symbol id="back-${id}" viewBox="0 0 100 140">
  <use href="#back-base"/>${motif}
</symbol>`,
  )
  .join('');

/** Corazón chico para la orla (arte propio, más redondo que el del palo). */
const SMALL_HEART =
  'M0 2.6 C-1.6 1.2 -3 0 -3 -1.4 C-3 -2.6 -1.4 -3.2 0 -1.8 C1.4 -3.2 3 -2.6 3 -1.4 C3 0 1.6 1.2 0 2.6 Z';

/**
 * Orlas para J, Q y K: motivos en el marco de la figura (x 22–78, y 8–132), lejos de los índices
 * (que están a la izquierda de x 20) y del medallón.
 */
const ORLA_SPOTS: readonly (readonly [number, number])[] = [
  [36, 8],
  [64, 8],
  [36, 132],
  [64, 132],
  [22, 70],
  [78, 70],
];

const ORLAS_SVG = `
<symbol id="orla-ivy" viewBox="0 0 100 140">
  <path class="s-orla-vine" d="M30 8 Q40 3 50 8 Q60 13 70 8 M30 132 Q40 137 50 132 Q60 127 70 132 M22 56 Q17 70 22 84 M78 56 Q83 70 78 84"/>
  <g class="s-orla-leaf">${ORLA_SPOTS.map(
    ([x, y], i) =>
      `<use href="#leaf" x="${String(x - 4)}" y="${String(y - 3)}" width="8" height="6" transform="rotate(${String(i * 60 - 30)} ${String(x)} ${String(y)})"/>`,
  ).join('')}</g>
</symbol>
<symbol id="orla-stars" viewBox="0 0 100 140">
  <g class="s-gold">${ORLA_SPOTS.map(
    ([x, y], i) =>
      `<use href="#sparkle" x="${String(x - (i < 4 ? 3 : 4))}" y="${String(y - (i < 4 ? 3 : 4))}" width="${i < 4 ? '6' : '8'}" height="${i < 4 ? '6' : '8'}"/>`,
  ).join('')}</g>
  <g class="s-orla-dot">${[
    [29, 8],
    [43, 8],
    [57, 8],
    [71, 8],
    [29, 132],
    [43, 132],
    [57, 132],
    [71, 132],
  ]
    .map(([x, y]) => `<circle cx="${String(x)}" cy="${String(y)}" r="0.9"/>`)
    .join('')}</g>
</symbol>
<symbol id="orla-hearts" viewBox="0 0 100 140">
  <g class="s-orla-heart">${ORLA_SPOTS.map(
    ([x, y]) =>
      `<path transform="translate(${String(x)} ${String(y)}) scale(${y === 70 ? '1.7' : '1.3'})" d="${SMALL_HEART}"/>`,
  ).join('')}</g>
</symbol>`;

export const COLLECTIBLES_SVG = `${BACK_BASE}${BACKS_SVG}${ORLAS_SVG}`;

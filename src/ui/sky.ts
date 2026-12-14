/**
 * Constelaciones de logros dibujadas en SVG. Formas originales (no son constelaciones reales):
 * una semilla que brota, raíces, una rama y una luna creciente. La estrella i corresponde al
 * logro i de esa constelación en el catálogo (un test verifica que las cuentas coincidan).
 */
import type { ConstellationId, ConstellationProgress } from '../pwa/achievements';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface ConstellationShape {
  /** Posiciones en un lienzo de 100 × 64. */
  readonly stars: readonly (readonly [number, number])[];
  /** Pares de estrellas unidas por una línea. */
  readonly edges: readonly (readonly [number, number])[];
}

export const SKY_WIDTH = 100;
export const SKY_HEIGHT = 64;

export const SHAPES: Readonly<Record<ConstellationId, ConstellationShape>> = {
  // Un corazón (por Diana): ocho estrellas en el contorno.
  heart: {
    stars: [
      [50, 58],
      [30, 42],
      [19, 25],
      [32, 9],
      [50, 21],
      [68, 9],
      [81, 25],
      [70, 42],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 0],
    ],
  },
  // Semilla abajo, tallo y dos hojas.
  seed: {
    stars: [
      [50, 60],
      [50, 40],
      [30, 20],
      [70, 16],
      [32, 46],
      [68, 44],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [1, 5],
    ],
  },
  // Raíces que se abren hacia abajo.
  root: {
    stars: [
      [50, 8],
      [50, 24],
      [30, 36],
      [70, 36],
      [16, 56],
      [42, 54],
      [84, 54],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [1, 3],
      [2, 4],
      [2, 5],
      [3, 6],
    ],
  },
  // Una rama en diagonal con dos ramitas.
  branch: {
    stars: [
      [8, 54],
      [24, 46],
      [40, 38],
      [56, 30],
      [74, 22],
      [92, 12],
      [36, 16],
      [70, 48],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [2, 6],
      [3, 7],
    ],
  },
  // Un búho: orejas, ojos y cuerpo.
  owl: {
    stars: [
      [34, 6],
      [66, 6],
      [40, 26],
      [60, 26],
      [50, 56],
    ],
    edges: [
      [0, 2],
      [1, 3],
      [2, 3],
      [2, 4],
      [3, 4],
    ],
  },
  // Luna creciente.
  moon: {
    stars: [
      [62, 6],
      [42, 15],
      [34, 32],
      [42, 49],
      [62, 58],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
};

function svgEl(tag: string, attrs: Readonly<Record<string, string>>): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}

export interface SkyOptions {
  /** Nombre accesible de cada estrella. */
  readonly label: (achievementId: string, lit: boolean) => string;
  /** Si se pasa, las estrellas se pueden tocar (y enfocar con teclado). */
  readonly onSelect?: (achievementId: string) => void;
}

/** Dibuja una constelación: estrellas encendidas o apagadas y líneas entre las encendidas. */
export function constellationSvg(
  progress: ConstellationProgress,
  unlocked: Readonly<Record<string, string>>,
  options: SkyOptions,
): SVGElement {
  const shape = SHAPES[progress.id];
  const svg = svgEl('svg', {
    class: progress.complete ? 'sky is-complete' : 'sky',
    'data-constellation': progress.id,
    viewBox: `0 0 ${String(SKY_WIDTH)} ${String(SKY_HEIGHT)}`,
  });
  const lit = progress.achievements.map((a) => a.id in unlocked);
  for (const [a, b] of shape.edges) {
    const from = shape.stars[a];
    const to = shape.stars[b];
    if (!from || !to) continue;
    const both = lit[a] === true && lit[b] === true;
    svg.appendChild(
      svgEl('line', {
        class: both ? 'sky__line is-lit' : 'sky__line',
        x1: String(from[0]),
        y1: String(from[1]),
        x2: String(to[0]),
        y2: String(to[1]),
      }),
    );
  }
  progress.achievements.forEach((achievement, i) => {
    const pos = shape.stars[i];
    if (!pos) return;
    const isLit = lit[i] === true;
    const g = svgEl('g', {
      class: isLit ? 'sky__star is-lit' : 'sky__star',
      transform: `translate(${String(pos[0])} ${String(pos[1])})`,
      'data-achievement': achievement.id,
    });
    // Área táctil amplia (invisible) y la estrella de cuatro puntas.
    g.append(
      svgEl('circle', { class: 'sky__hit', r: '7' }),
      svgEl('path', {
        class: 'sky__shape',
        d: 'M0 -3.4 Q0.5 -0.5 3.4 0 Q0.5 0.5 0 3.4 Q-0.5 0.5 -3.4 0 Q-0.5 -0.5 0 -3.4 Z',
      }),
    );
    const name = options.label(achievement.id, isLit);
    if (options.onSelect) {
      const select = options.onSelect;
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', name);
      g.addEventListener('click', () => {
        select(achievement.id);
      });
      g.addEventListener('keydown', (event) => {
        if (event instanceof KeyboardEvent && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          select(achievement.id);
        }
      });
    } else {
      g.setAttribute('aria-hidden', 'true');
    }
    svg.appendChild(g);
  });
  if (!options.onSelect) svg.setAttribute('aria-hidden', 'true');
  return svg;
}

/**
 * Dónde va cada constelación en el fondo de la mesa y de la portada (en % de la pantalla).
 * Al principio sus estrellas se ven como las demás del cielo; cada logro enciende la suya, y
 * dos vecinas encendidas se unen con una línea. Así el cielo se va "llenando" con el progreso.
 */
const BACKDROP_PLACES: Readonly<Record<ConstellationId, Readonly<Record<string, string>>>> = {
  heart: { left: '3%', top: '7%' },
  seed: { left: '4%', top: '42%' },
  moon: { right: '3%', top: '9%' },
  owl: { right: '4%', top: '42%' },
  branch: { left: '2%', bottom: '7%' },
  root: { right: '3%', bottom: '9%' },
};

/** Fondo vivo: las cuatro constelaciones de logros escondidas en el cielo. */
export function skyBackdrop(
  constellations: readonly ConstellationProgress[],
  unlocked: Readonly<Record<string, string>>,
): HTMLElement {
  const layer = document.createElement('div');
  layer.className = 'sky-backdrop';
  layer.setAttribute('aria-hidden', 'true');
  for (const progress of constellations) {
    const shape = SHAPES[progress.id];
    const place = document.createElement('div');
    place.className = progress.complete ? 'sky-backdrop__place is-complete' : 'sky-backdrop__place';
    place.dataset['constellation'] = progress.id;
    for (const [side, value] of Object.entries(BACKDROP_PLACES[progress.id])) {
      place.style.setProperty(side, value);
    }
    const svg = svgEl('svg', { viewBox: `0 0 ${String(SKY_WIDTH)} ${String(SKY_HEIGHT)}` });
    const lit = progress.achievements.map((a) => a.id in unlocked);
    // Solo se dibujan las líneas entre estrellas encendidas: sin progreso no hay ninguna.
    for (const [a, b] of shape.edges) {
      const from = shape.stars[a];
      const to = shape.stars[b];
      if (!from || !to || lit[a] !== true || lit[b] !== true) continue;
      svg.appendChild(
        svgEl('line', {
          class: 'sky-backdrop__line',
          x1: String(from[0]),
          y1: String(from[1]),
          x2: String(to[0]),
          y2: String(to[1]),
        }),
      );
    }
    shape.stars.forEach(([x, y], i) => {
      const at = `translate(${String(x)} ${String(y)})`;
      svg.appendChild(
        lit[i] === true
          ? svgEl('path', {
              class: 'sky-backdrop__star is-lit',
              transform: at,
              // Desfase del titileo para que no parpadeen todas juntas.
              style: `animation-delay: -${String((i * 0.9) % 4)}s`,
              d: 'M0 -2.6 Q0.4 -0.4 2.6 0 Q0.4 0.4 0 2.6 Q-0.4 0.4 -2.6 0 Q-0.4 -0.4 0 -2.6 Z',
            })
          : svgEl('circle', { class: 'sky-backdrop__star', transform: at, r: '0.7' }),
      );
    });
    place.appendChild(svg);
    layer.appendChild(place);
  }
  return layer;
}

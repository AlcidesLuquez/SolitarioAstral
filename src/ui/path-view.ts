/**
 * Vista "Camino del bosque" de la portada: un mapa SVG que sube del bosque a la montaña y al
 * cielo, con un círculo por tramo (superado, abierto o cerrado). DOM con `createElement`.
 */
import { FOREST_PATH, isLevelOpen, type PathProgress, type PathZone } from '../pwa/forest-path';
import type { MessageKey, Translator } from './i18n';

const SVG_NS = 'http://www.w3.org/2000/svg';
const WIDTH = 100;
const HEIGHT = 230;

export interface PathModel {
  readonly tr: Translator;
  readonly progress: PathProgress;
  readonly variantName: (id: string) => string;
  readonly formatDuration: (ms: number) => string;
}

export interface PathActions {
  readonly play: (level: number) => void;
  readonly back: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Readonly<Record<string, string | number>>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

/** Posición de cada tramo: zigzag suave de abajo (tramo 0) hacia arriba. */
export function levelPoint(level: number, count: number): { x: number; y: number } {
  const top = 18;
  const bottom = HEIGHT - 16;
  const t = count <= 1 ? 0 : level / (count - 1);
  return {
    x: 50 + 30 * Math.sin(level * 1.1),
    y: bottom - t * (bottom - top),
  };
}

/** Escenario: pinos abajo, montañas en el medio y estrellas y luna arriba. */
function scenery(): SVGGElement {
  const g = svg('g', { class: 'path-map__scenery', 'aria-hidden': 'true' });
  // Cielo: estrellas y luna.
  const stars: [number, number, number][] = [
    [12, 14, 0.8],
    [26, 30, 0.6],
    [80, 10, 0.9],
    [88, 34, 0.6],
    [64, 22, 0.5],
    [8, 48, 0.6],
    [92, 56, 0.7],
  ];
  for (const [x, y, r] of stars)
    g.appendChild(svg('circle', { class: 'path-map__star', cx: x, cy: y, r }));
  g.appendChild(
    svg('path', { class: 'path-map__moon', d: 'M14 10 A7 7 0 1 0 20 20 A5.5 5.5 0 1 1 14 10 Z' }),
  );
  // Montañas.
  g.appendChild(
    svg('path', {
      class: 'path-map__mountain',
      d: 'M0 130 L18 96 L30 112 L48 80 L64 106 L78 90 L100 122 L100 150 L0 150 Z',
    }),
  );
  g.appendChild(
    svg('path', {
      class: 'path-map__snow',
      d: 'M44 87 L48 80 L52 87 L49 85 Z M75 95 L78 90 L81 95 Z',
    }),
  );
  // Bosque: hileras de pinos.
  const pine = (x: number, base: number, h: number): string =>
    `M${String(x)} ${String(base - h)} L${String(x + h * 0.32)} ${String(base)} L${String(x - h * 0.32)} ${String(base)} Z`;
  let d = '';
  for (let x = -4; x <= 104; x += 9) d += pine(x, 196 + (x % 3), 20 + ((x * 7) % 9));
  for (let x = 2; x <= 104; x += 11) d += pine(x, 230, 26 + ((x * 5) % 8));
  g.appendChild(svg('path', { class: 'path-map__forest', d }));
  return g;
}

function zoneLabel(tr: Translator, zone: PathZone): string {
  return tr.t(`pathZone.${zone}` as MessageKey); // claves fijas en es.ts y ru.ts
}

export function pathView(model: PathModel, actions: PathActions): HTMLElement {
  const { tr, progress } = model;
  const view = el('section', 'path');
  view.setAttribute('aria-labelledby', 'path-title');
  const heading = el('h2', 'cover__stats-title', tr.t('pathTitle'));
  heading.id = 'path-title';
  const done = FOREST_PATH.filter((_, i) => i in progress).length;
  const summary = el(
    'p',
    'field__hint path__summary',
    tr.t('pathDone', { done: String(done), total: String(FOREST_PATH.length) }),
  );
  const detail = el('p', 'path__detail');
  detail.setAttribute('aria-live', 'polite');

  const map = svg('svg', {
    class: 'path-map',
    viewBox: `0 0 ${String(WIDTH)} ${String(HEIGHT)}`,
    role: 'group',
    'aria-label': tr.t('pathTitle'),
  });
  map.appendChild(scenery());
  const count = FOREST_PATH.length;
  // Sendero.
  let trail = '';
  for (let i = 0; i < count; i++) {
    const { x, y } = levelPoint(i, count);
    trail += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  map.appendChild(svg('path', { class: 'path-map__trail', d: trail }));

  const describe = (i: number): string => {
    const level = FOREST_PATH[i];
    if (!level) return '';
    const best = progress[i];
    const status = best
      ? tr.t('pathLevelDone', {
          moves: tr.plural('moves', best.moves),
          time: model.formatDuration(best.timeMs),
        })
      : isLevelOpen(progress, i)
        ? tr.t('pathLevelOpen')
        : tr.t('pathLevelLocked');
    return `${tr.t('pathLevel', { n: String(i + 1) })} · ${zoneLabel(tr, level.zone)} · ${model.variantName(level.variant)}. ${status}`;
  };

  FOREST_PATH.forEach((level, i) => {
    const { x, y } = levelPoint(i, count);
    const open = isLevelOpen(progress, i) && level.seed !== '';
    const doneHere = i in progress;
    const node = svg('g', {
      class: `path-map__node${doneHere ? ' is-done' : open ? ' is-open' : ' is-locked'}`,
      role: 'button',
      tabindex: open ? 0 : -1,
      'aria-label': describe(i),
      'aria-disabled': String(!open),
      'data-level': i,
    });
    node.append(
      svg('circle', { class: 'path-map__hit', cx: x, cy: y, r: 8 }),
      svg('circle', { class: 'path-map__dot', cx: x, cy: y, r: 5 }),
    );
    const label = svg('text', { class: 'path-map__num', x, y: y + 1.8, 'text-anchor': 'middle' });
    label.textContent = String(i + 1);
    node.appendChild(label);
    const activate = (): void => {
      detail.textContent = describe(i);
      if (open) actions.play(i);
    };
    node.addEventListener('click', activate);
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
    node.addEventListener('focus', () => {
      detail.textContent = describe(i);
    });
    map.appendChild(node);
  });

  const back = el('button', 'button cover__back', tr.t('coverBack'));
  back.type = 'button';
  back.addEventListener('click', actions.back);
  view.append(heading, summary, map, detail, el('p', 'field__hint', tr.t('pathHelp')), back);
  return view;
}

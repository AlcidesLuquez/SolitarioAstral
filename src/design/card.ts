import { suitColor, type Rank, type Suit } from '../engine';
import { cardBackName, cardName, rankIndex, type Locale } from './labels';
import { PIP_SIZE, pipLayout } from './pips';
import { FACE_SIGNS } from './sprite';

/** Nivel de detalle: completo (orla, pips, medallones) o compacto (índice grande + símbolo). */
export type CardDetail = 'full' | 'compact';

export interface CardView {
  readonly suit: Suit;
  readonly rank: Rank;
  readonly faceUp: boolean;
  readonly detail: CardDetail;
  readonly locale: Locale;
  /** Reverso elegido (v2); por defecto, el clásico. */
  readonly back?: string;
  /** Orla de las figuras (v2); por defecto, ninguna. */
  readonly orla?: string;
}

/** Ancho de la carta en unidades del viewBox (alto: 140). */
export const CARD_VIEW_WIDTH = 100;

/** Ids de reverso y orla: van en clases y `href`, así que solo letras minúsculas. */
const SAFE_ID = /^[a-z]{1,20}$/;
export const CARD_VIEW_HEIGHT = 140;

/** Umbral por defecto si el token `--card-compact-below` no está disponible. */
export const DEFAULT_COMPACT_BELOW_PX = 64;

export function chooseDetail(renderedWidthPx: number, compactBelowPx: number): CardDetail {
  return renderedWidthPx < compactBelowPx ? 'compact' : 'full';
}

/** Lee el umbral del token CSS (`--card-compact-below`), con valor por defecto. */
export function compactThresholdPx(root: Element): number {
  const raw = getComputedStyle(root).getPropertyValue('--card-compact-below');
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_COMPACT_BELOW_PX;
}

const ELEMENT_OF: Readonly<Record<Suit, string>> = {
  hearts: 'water',
  diamonds: 'earth',
  clubs: 'fire',
  spades: 'air',
};

const ATTRIBUTE_OF: Readonly<Record<11 | 12 | 13, string>> = {
  11: 'attr-sprig', // J: Explorador / Guardián
  12: 'attr-tiara', // Q: Sacerdotisa / Oráculo
  13: 'attr-antlers', // K: Rey del bosque / Astrónomo
};

const SVG_NS = 'http://www.w3.org/2000/svg';

type Attrs = Readonly<Record<string, string | number>>;

function svgEl<K extends keyof SVGElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs: Attrs = {},
  children: readonly Element[] = [],
): SVGElementTagNameMap[K] {
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  for (const child of children) el.appendChild(child);
  return el;
}

function use(
  doc: Document,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Attrs = {},
) {
  return svgEl(doc, 'use', { href: `#${id}`, x, y, width: w, height: h, ...extra });
}

/** Texto del índice; las etiquetas de dos caracteres ("10") se ajustan al ancho disponible. */
function indexText(doc: Document, label: string, attrs: Attrs, maxWidth: number): SVGTextElement {
  const text = svgEl(doc, 'text', {
    class: 'card__rank',
    ...attrs,
    ...(label.length > 1 ? { textLength: maxWidth, lengthAdjust: 'spacingAndGlyphs' } : {}),
  });
  text.textContent = label;
  return text;
}

function fullIndex(doc: Document, view: CardView): SVGGElement {
  return svgEl(doc, 'g', { class: 'card__index' }, [
    indexText(
      doc,
      rankIndex(view.rank, view.locale),
      { x: 11.5, y: 26.5, 'font-size': 26, 'text-anchor': 'middle' },
      21,
    ),
    use(doc, `suit-${view.suit}-solid`, 4.5, 31, 14, 14),
  ]);
}

function fullFace(doc: Document, view: CardView): Element[] {
  const parts: Element[] = [fullIndex(doc, view)];
  const bottom = svgEl(doc, 'g', { transform: 'rotate(180 50 70)' }, [fullIndex(doc, view)]);

  if (view.rank === 1) {
    parts.push(use(doc, `ace-${ELEMENT_OF[view.suit]}`, 18, 38, 64, 64));
  } else if (view.rank >= 11) {
    const rank = view.rank as 11 | 12 | 13; // acotado por el if
    const sign = FACE_SIGNS[view.suit][rank - 11];
    parts.push(use(doc, 'frame-face', 0, 0, 100, 140));
    if (view.orla && view.orla !== 'none' && SAFE_ID.test(view.orla))
      parts.push(use(doc, `orla-${view.orla}`, 0, 0, 100, 140));
    if (rank === 11) parts.push(use(doc, 'attr-staff', 0, 0, 100, 140));
    parts.push(
      use(doc, 'medallion', 27, 50, 46, 46),
      use(doc, `const-${sign ?? 'aries'}`, 33, 56, 34, 34),
      use(doc, ATTRIBUTE_OF[rank], 24, 24, 52, 26),
      use(doc, `suit-${view.suit}`, 40.5, 100, 19, 19),
    );
  } else {
    parts.push(use(doc, 'orla', 0, 0, 100, 140));
    for (const pip of pipLayout(view.rank)) {
      const half = PIP_SIZE / 2;
      parts.push(
        use(
          doc,
          `suit-${view.suit}`,
          pip.x - half,
          pip.y - half,
          PIP_SIZE,
          PIP_SIZE,
          pip.flip ? { transform: `rotate(180 ${String(pip.x)} ${String(pip.y)})` } : {},
        ),
      );
    }
  }
  parts.push(bottom);
  return parts;
}

function compactFace(doc: Document, view: CardView): Element[] {
  const parts: Element[] = [
    indexText(doc, rankIndex(view.rank, view.locale), { x: 5, y: 36, 'font-size': 44 }, 50),
    use(doc, `suit-${view.suit}-solid`, 63, 6, 30, 30),
  ];
  if (view.rank >= 11) {
    parts.push(svgEl(doc, 'circle', { class: 'card__face-ring', cx: 50, cy: 92, r: 27 }));
    parts.push(use(doc, `suit-${view.suit}-solid`, 33, 75, 34, 34));
  } else {
    const size = view.rank === 1 ? 54 : 42;
    parts.push(use(doc, `suit-${view.suit}-solid`, 50 - size / 2, 92 - size / 2, size, size));
  }
  return parts;
}

/**
 * Crea el SVG de una carta. Requiere el sprite en el documento (`ensureSprite`). Las piezas se
 * referencian con `<use>`; el índice es texto real (accesible y nítido).
 */
export function createCardElement(doc: Document, view: CardView): SVGSVGElement {
  const classes = ['card', `card--${view.detail}`];
  let label: string;
  let content: Element[];
  if (view.faceUp) {
    classes.push(`card--${suitColor(view.suit)}`, `card--${view.suit}`);
    label = cardName(view.suit, view.rank, view.locale);
    content = [
      svgEl(doc, 'rect', { class: 'card__bg', x: 0.5, y: 0.5, width: 99, height: 139, rx: 7 }),
      ...(view.detail === 'full' ? fullFace(doc, view) : compactFace(doc, view)),
    ];
  } else {
    const back = view.back !== undefined && SAFE_ID.test(view.back) ? view.back : 'classic';
    classes.push('card--back', `card--back-${back}`);
    label = cardBackName(view.locale);
    const full = back === 'classic' ? 'back-full' : `back-${back}`;
    content = [
      use(doc, view.detail === 'full' ? full : 'back-compact', 0, 0, 100, 140),
      svgEl(doc, 'rect', { class: 'card__edge', x: 0.5, y: 0.5, width: 99, height: 139, rx: 7 }),
    ];
  }
  return svgEl(
    doc,
    'svg',
    {
      class: classes.join(' '),
      viewBox: `0 0 ${String(CARD_VIEW_WIDTH)} ${String(CARD_VIEW_HEIGHT)}`,
      role: 'img',
      'aria-label': label,
    },
    content,
  );
}

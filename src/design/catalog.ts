/**
 * Catálogo visual (/catalog.html): las 52 cartas, el reverso y mesas de ejemplo, en tamaño
 * grande y en tamaño Spider, para revisar la dirección visual en el iPhone.
 */
import { BACKS, ORLAS } from '../pwa/collection';
import './fonts.css';
import './tokens.css';
import './table.css';
import './card.css';
import './catalog.css';

import { RANKS, SUITS, type Rank, type Suit } from '../engine';
import { chooseDetail, compactThresholdPx, createCardElement, type CardDetail } from './card';
import { LOCALES, type Locale } from './labels';
import { ensureSprite } from './sprite';

const TEXT: Readonly<Record<Locale, Readonly<Record<string, string>>>> = {
  es: {
    title: 'Catálogo de cartas',
    intro:
      'Agua (corazones) y Tierra (diamantes) en cobre; Fuego (tréboles) y Aire (picas) en índigo.',
    large: 'Tamaño grande · nivel completo',
    spider: 'Tamaño Spider (35 px) · nivel compacto',
    threshold: 'Alrededor del umbral: completo vs. compacto',
    tableKlondike: 'Mesa de ejemplo · Klondike (ancho real del dispositivo)',
    tableSpider: 'Mesa de ejemplo · Spider, 10 columnas',
    empty: 'Pilas vacías: fundación, columna (Rey), stock y celda libre',
  },
  ru: {
    title: 'Каталог карт',
    intro: 'Вода (червы) и Земля (бубны) — медные; Огонь (трефы) и Воздух (пики) — индиго.',
    large: 'Крупный размер · полная детализация',
    spider: 'Размер «Паук» (35 px) · компактный вид',
    threshold: 'Около порога: полный и компактный вид',
    tableKlondike: 'Пример стола · «Косынка» (реальная ширина экрана)',
    tableSpider: 'Пример стола · «Паук», 10 столбцов',
    empty: 'Пустые стопки: дом, столбец (король), колода и свободная ячейка',
  },
};

function t(locale: Locale, key: string): string {
  return TEXT[locale][key] ?? key;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function card(
  suit: Suit,
  rank: Rank,
  faceUp: boolean,
  detail: CardDetail,
  locale: Locale,
): SVGSVGElement {
  return createCardElement(document, { suit, rank, faceUp, detail, locale });
}

function cell(node: Element, caption?: string): HTMLElement {
  const wrapper = el('div', 'catalog__cell');
  wrapper.appendChild(node);
  if (caption) wrapper.appendChild(el('div', 'catalog__caption', caption));
  return wrapper;
}

function deckRows(detail: CardDetail, sizeClass: string, locale: Locale): HTMLElement[] {
  const rows = SUITS.map((suit) => {
    const row = el('div', `catalog__row ${sizeClass}`);
    for (const rank of RANKS) row.appendChild(cell(card(suit, rank, true, detail, locale)));
    return row;
  });
  // Reversos coleccionables (v2), con su nombre interno.
  const backs = el('div', `catalog__row ${sizeClass}`);
  for (const back of BACKS) {
    backs.appendChild(
      cell(
        createCardElement(document, {
          suit: 'spades',
          rank: 1,
          faceUp: false,
          detail,
          locale,
          back,
        }),
        back,
      ),
    );
  }
  rows.push(backs);
  // Orlas de las figuras (v2): la reina de corazones con cada una.
  if (detail === 'full') {
    const orlas = el('div', `catalog__row ${sizeClass}`);
    for (const orla of ORLAS) {
      orlas.appendChild(
        cell(
          createCardElement(document, {
            suit: 'hearts',
            rank: 12,
            faceUp: true,
            detail,
            locale,
            orla,
          }),
          orla,
        ),
      );
    }
    rows.push(orlas);
  }
  return rows;
}

function slot(runeId: string): HTMLElement {
  const box = el('div', 'slot');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'slot__rune');
  svg.setAttribute('viewBox', runeId === 'rune-stock' ? '0 0 30 30' : '0 0 20 30');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${runeId}`);
  svg.appendChild(use);
  box.appendChild(svg);
  return box;
}

type Spec = readonly [Suit, Rank, boolean];

/** Columna solapada; el detalle se elige según el ancho real de la carta. */
function column(
  cards: readonly Spec[],
  widthPx: number,
  threshold: number,
  locale: Locale,
): HTMLElement {
  const detail = chooseDetail(widthPx, threshold);
  const strip = getComputedStyle(document.documentElement).getPropertyValue(
    detail === 'full' ? '--card-index-strip-full' : '--card-index-strip-compact',
  );
  const col = el('div', 'demo__column');
  for (const [suit, rank, faceUp] of cards) {
    const svg = card(suit, rank, faceUp, detail, locale);
    // Las cartas boca abajo se solapan más: solo asoma el borde.
    svg.style.setProperty('--strip', faceUp ? strip : 'var(--card-facedown-strip)');
    col.appendChild(svg);
  }
  return col;
}

const KLONDIKE_COLUMNS: readonly (readonly Spec[])[] = [
  [
    ['spades', 13, true],
    ['hearts', 12, true],
    ['clubs', 11, true],
    ['diamonds', 10, true],
  ],
  [
    ['clubs', 4, false],
    ['diamonds', 9, true],
    ['spades', 8, true],
  ],
  [
    ['clubs', 4, false],
    ['hearts', 2, false],
    ['hearts', 1, true],
  ],
  [
    ['clubs', 4, false],
    ['hearts', 2, false],
    ['spades', 5, false],
    ['clubs', 7, true],
    ['hearts', 6, true],
    ['spades', 5, true],
  ],
  [
    ['diamonds', 13, true],
    ['clubs', 12, true],
    ['hearts', 11, true],
    ['clubs', 10, true],
    ['diamonds', 9, true],
  ],
  [
    ['clubs', 4, false],
    ['clubs', 4, false],
    ['clubs', 4, false],
    ['clubs', 4, false],
    ['diamonds', 3, true],
  ],
  [],
];

/** Mide el ancho real de carta que tendrá una mesa dentro del contenedor. */
function measureCardWidth(wrap: HTMLElement, demo: HTMLElement): number {
  wrap.appendChild(demo);
  return Number.parseFloat(getComputedStyle(demo).gridTemplateColumns);
}

function klondikeDemo(wrap: HTMLElement, locale: Locale, threshold: number): void {
  const demo = el('div', 'demo');
  const width = measureCardWidth(wrap, demo);
  const detail = chooseDetail(width, threshold);

  demo.appendChild(cell(card('spades', 1, false, detail, locale)));
  demo.appendChild(cell(card('clubs', 6, true, detail, locale)));
  demo.appendChild(el('div'));
  demo.appendChild(cell(card('diamonds', 1, true, detail, locale)));
  demo.appendChild(slot('rune-foundation'));
  demo.appendChild(slot('rune-foundation'));
  demo.appendChild(slot('rune-foundation'));
  for (const specs of KLONDIKE_COLUMNS) {
    demo.appendChild(
      specs.length > 0 ? column(specs, width, threshold, locale) : slot('rune-king'),
    );
  }
}

function spiderDemo(wrap: HTMLElement, locale: Locale, threshold: number): void {
  const demo = el('div', 'demo demo--spider');
  const width = measureCardWidth(wrap, demo);
  const suits: readonly Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
  for (let c = 0; c < 10; c++) {
    const specs: Spec[] = [];
    const hidden = c < 4 ? 4 : 3;
    for (let i = 0; i < hidden; i++) specs.push(['spades', 1, false]);
    const suit = suits[c % 4] ?? 'spades';
    const top = (13 - (c % 5)) as Rank; // 13..9: siempre un rango válido
    for (let k = 0; k < 6; k++) specs.push([suit, (top - k) as Rank, true]); // top-k >= 4
    // Las dos últimas columnas: escalera tapada al repartir (atenuada).
    const covered = c >= 8;
    if (covered) specs.push(['clubs', 13, true]);
    const col = column(specs, width, threshold, locale);
    if (covered) {
      [...col.children].slice(hidden, -1).forEach((node) => {
        node.classList.add('is-blocked');
      });
    }
    demo.appendChild(col);
  }
}

function render(locale: Locale): void {
  document.documentElement.lang = locale;
  const root = document.getElementById('catalog');
  if (!root) return;
  const threshold = compactThresholdPx(document.documentElement);
  root.replaceChildren();

  root.appendChild(el('h1', '', t(locale, 'title')));
  const bar = el('div', 'catalog__bar');
  for (const option of LOCALES) {
    const button = el('button', '', option === 'es' ? 'Español' : 'Русский');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(option === locale));
    button.addEventListener('click', () => {
      render(option);
    });
    bar.appendChild(button);
  }
  root.appendChild(bar);
  root.appendChild(el('p', '', t(locale, 'intro')));

  root.appendChild(el('h2', '', t(locale, 'tableKlondike')));
  const klondikeWrap = el('div', 'demo-wrap');
  root.appendChild(klondikeWrap);
  klondikeDemo(klondikeWrap, locale, threshold);

  root.appendChild(el('h2', '', t(locale, 'tableSpider')));
  const spiderWrap = el('div', 'demo-wrap');
  root.appendChild(spiderWrap);
  spiderDemo(spiderWrap, locale, threshold);

  root.appendChild(el('h2', '', t(locale, 'large')));
  for (const row of deckRows('full', 'catalog__row--large', locale)) root.appendChild(row);

  root.appendChild(el('h2', '', t(locale, 'spider')));
  for (const row of deckRows('compact', 'catalog__row--spider', locale)) root.appendChild(row);

  root.appendChild(el('h2', '', t(locale, 'threshold')));
  const thresholdRow = el('div', 'catalog__row catalog__row--threshold');
  for (const [w, detail] of [
    [35, 'compact'],
    [63, 'compact'],
    [64, 'full'],
    [90, 'full'],
  ] as const) {
    const c = cell(card('hearts', 12, true, detail, locale), `${String(w)} px`);
    c.style.setProperty('--card-w', `${String(w)}px`);
    thresholdRow.appendChild(c);
    const ten = cell(card('clubs', 10, true, detail, locale), `${String(w)} px`);
    ten.style.setProperty('--card-w', `${String(w)}px`);
    thresholdRow.appendChild(ten);
  }
  root.appendChild(thresholdRow);

  root.appendChild(el('h2', '', t(locale, 'empty')));
  const empties = el('div', 'catalog__row catalog__row--large');
  for (const rune of ['rune-foundation', 'rune-king', 'rune-stock', 'rune-cell']) {
    empties.appendChild(cell(slot(rune)));
  }
  root.appendChild(empties);
}

ensureSprite(document);
const preferred: Locale = navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'es';
render(preferred);

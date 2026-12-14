/**
 * Vista "Diario" de la portada (v2): las últimas 30 partidas con su semilla y un botón para
 * volver a jugar cada una, y un gráfico de victorias por semana con el juego favorito.
 * DOM con `createElement` y `textContent`; el gráfico es SVG.
 */
import { formatSeed } from '../engine';
import type { GameRecord } from '../pwa/progress';
import { favoriteVariant, lastWeeks, type WeeklyLog } from '../pwa/weekly';
import type { Translator } from './i18n';

const SVG_NS = 'http://www.w3.org/2000/svg';
const WEEKS_SHOWN = 8;

export interface JournalModel {
  readonly tr: Translator;
  readonly journal: readonly GameRecord[];
  readonly weekly: WeeklyLog;
  readonly today: string;
  readonly variantName: (id: string) => string;
  readonly formatDuration: (ms: number) => string;
  readonly formatDay: (day: string) => string;
}

export interface JournalActions {
  readonly replay: (record: GameRecord) => void;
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

/** "26 oct." */
function shortDay(day: string, locale: string): string {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(
    new Date(y, m - 1, d),
  );
}

/** Barras por semana: jugadas (tenue) y ganadas (dorado), con una lectura en texto. */
function weeklyChart(model: JournalModel): HTMLElement {
  const { tr } = model;
  const weeks = lastWeeks(model.weekly, model.today, WEEKS_SHOWN);
  const box = el('figure', 'week-chart');
  const max = Math.max(1, ...weeks.map((w) => w.played));
  const width = 100;
  const height = 40;
  const slot = width / weeks.length;
  const chart = svg('svg', {
    class: 'week-chart__svg',
    viewBox: `0 0 ${String(width)} ${String(height + 8)}`,
    role: 'img',
    'aria-label': tr.t('weeklyChartLabel', {
      summary: weeks
        .map((w) =>
          tr.t('weeklyChartWeek', {
            day: model.formatDay(w.week),
            won: String(w.won),
            played: String(w.played),
          }),
        )
        .join('; '),
    }),
  });
  chart.appendChild(
    svg('line', { class: 'week-chart__axis', x1: 0, y1: height, x2: width, y2: height }),
  );
  weeks.forEach((w, i) => {
    const x = i * slot + slot * 0.2;
    const barW = slot * 0.6;
    const playedH = (w.played / max) * height;
    const wonH = (w.won / max) * height;
    chart.append(
      svg('rect', {
        class: 'week-chart__played',
        x,
        y: height - playedH,
        width: barW,
        height: playedH,
        rx: 1,
      }),
      svg('rect', {
        class: 'week-chart__won',
        x,
        y: height - wonH,
        width: barW,
        height: wonH,
        rx: 1,
      }),
    );
    if (i === weeks.length - 1 || i === 0) {
      const label = svg('text', {
        class: 'week-chart__label',
        x: i === 0 ? x : x + barW,
        y: height + 6,
        'text-anchor': i === 0 ? 'start' : 'end',
      });
      label.textContent = i === 0 ? shortDay(w.week, tr.locale) : tr.t('weeklyThisWeek');
      chart.appendChild(label);
    }
  });
  const caption = el('figcaption', 'field__hint week-chart__caption');
  const favorite = favoriteVariant(model.weekly);
  caption.textContent = [
    tr.t('weeklyLegend'),
    favorite ? tr.t('weeklyFavorite', { game: model.variantName(favorite) }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  box.append(chart, caption);
  return box;
}

export function journalView(model: JournalModel, actions: JournalActions): HTMLElement {
  const { tr } = model;
  const view = el('section', 'journal');
  view.setAttribute('aria-labelledby', 'journal-title');
  const heading = el('h2', 'cover__stats-title', tr.t('journalTitle'));
  heading.id = 'journal-title';
  view.append(heading, el('h3', 'challenges__subtitle', tr.t('weeklyTitle')), weeklyChart(model));

  view.appendChild(el('h3', 'challenges__subtitle', tr.t('journalRecent')));
  if (model.journal.length === 0) {
    view.appendChild(el('p', 'field__hint', tr.t('journalEmpty')));
  }
  const list = el('ul', 'challenges__list');
  // El diario ya viene con la más reciente primero.
  for (const record of model.journal) {
    const item = el('li', record.won ? 'challenge is-done' : 'challenge');
    const info = el('div', 'challenge__info');
    info.append(
      el(
        'span',
        'challenge__name',
        `${record.won ? '✦ ' : ''}${model.variantName(record.variant)}`,
      ),
      el(
        'span',
        'challenge__desc',
        [
          model.formatDay(record.day),
          record.won ? tr.t('journalWon') : tr.t('journalLeft'),
          tr.plural('moves', record.moves),
          model.formatDuration(record.timeMs),
        ].join(' · '),
      ),
      el('span', 'challenge__best', formatSeed(record.seed)),
    );
    const again = el('button', 'button', tr.t('journalReplay'));
    again.type = 'button';
    again.setAttribute(
      'aria-label',
      `${tr.t('journalReplay')}: ${model.variantName(record.variant)} ${formatSeed(record.seed)}`,
    );
    again.addEventListener('click', () => {
      actions.replay(record);
    });
    item.append(info, again);
    list.appendChild(item);
  }
  const back = el('button', 'button cover__back', tr.t('coverBack'));
  back.type = 'button';
  back.addEventListener('click', actions.back);
  view.append(list, back);
  return view;
}

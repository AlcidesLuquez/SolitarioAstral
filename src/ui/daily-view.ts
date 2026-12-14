/**
 * Vista "Mano del día" de la portada: la luna de hoy, la racha, la mano de cada juego y un
 * calendario lunar del mes con lo jugado y lo ganado. DOM con `createElement` y `textContent`.
 */
import { currentStreak, longestStreak, MOON_HAND_KEY, type DailyLog } from '../pwa/daily';
import { moonPhaseForDay, specialMoonDay, type MoonPhaseName } from '../pwa/moon';
import type { Locale } from '../design/labels';
import type { MessageKey, Translator } from './i18n';
import { moonIcon } from './moon-icon';

export interface DailyModel {
  readonly tr: Translator;
  readonly today: string;
  readonly log: DailyLog;
  /** Manos de hoy: un id de juego por mano, más `moon` en luna llena o nueva. */
  readonly hands: readonly string[];
  readonly handName: (id: string) => string;
}

export interface DailyActions {
  readonly play: (variantId: string) => void;
  readonly share: (variantId: string) => void;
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

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

export function moonName(tr: Translator, name: MoonPhaseName): string {
  // Cada fase tiene su clave `moon.<fase>` en es.ts y ru.ts (lo verifica un test).
  return tr.t(`moon.${name}` as MessageKey);
}

function dayKey(year: number, month: number, day: number): string {
  return `${String(year)}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Calendario de un mes (lunes primero, como en español y ruso). */
function calendar(model: DailyModel, year: number, month: number, locale: Locale): HTMLElement {
  const { tr } = model;
  const grid = el('div', 'calendar__grid');
  grid.setAttribute('role', 'grid');
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  // 5 de enero de 2026 fue lunes.
  for (let i = 0; i < 7; i++) {
    const head = el('div', 'calendar__weekday', weekday.format(new Date(2026, 0, 5 + i)));
    head.setAttribute('aria-hidden', 'true');
    grid.appendChild(head);
  }
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) grid.appendChild(el('div', 'calendar__blank'));
  const days = new Date(year, month + 1, 0).getDate();
  const full = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
  for (let d = 1; d <= days; d++) {
    const key = dayKey(year, month, d);
    const games = model.log[key] ?? {};
    const results = Object.values(games);
    const won = results.some((r) => r.won);
    const played = results.length > 0;
    const future = key > model.today;
    const cell = el('div', 'calendar__day');
    cell.classList.toggle('is-today', key === model.today);
    cell.classList.toggle('is-future', future);
    cell.classList.toggle('is-won', won);
    cell.classList.toggle('is-played', played && !won);
    const special = specialMoonDay(key);
    if (special) cell.classList.add(`is-${special}-moon`);
    const phase = moonPhaseForDay(key);
    cell.append(
      moonIcon(phase.fraction, 'moon-icon calendar__moon'),
      el('span', 'calendar__num', String(d)),
    );
    if (won || played) cell.appendChild(el('span', 'calendar__mark', won ? '✦' : '·'));
    const status = won ? tr.t('dailyWon') : played ? tr.t('dailyPlayed') : '';
    cell.setAttribute(
      'aria-label',
      [full.format(new Date(year, month, d)), moonName(tr, phase.name), status]
        .filter(Boolean)
        .join(', '),
    );
    cell.setAttribute('role', 'gridcell');
    grid.appendChild(cell);
  }
  return grid;
}

export function dailyView(model: DailyModel, actions: DailyActions): HTMLElement {
  const { tr, today } = model;
  const locale = tr.locale;
  const view = el('section', 'daily');
  view.setAttribute('aria-labelledby', 'daily-title');
  const heading = el('h2', 'cover__stats-title', tr.t('dailyTitle'));
  heading.id = 'daily-title';

  // La luna de hoy.
  const phase = moonPhaseForDay(today);
  const special = specialMoonDay(today);
  const moon = el('div', 'daily__moon');
  const moonText = el('div', 'daily__moon-text');
  moonText.append(
    el('span', 'daily__moon-name', moonName(tr, phase.name)),
    el(
      'span',
      'daily__moon-detail',
      special
        ? tr.t(special === 'full' ? 'dailyFullMoon' : 'dailyNewMoon')
        : tr.t('dailyIllumination', { n: String(Math.round(phase.illumination * 100)) }),
    ),
  );
  moon.append(moonIcon(phase.fraction, 'moon-icon daily__moon-icon'), moonText);

  const streak = el(
    'p',
    'daily__streak',
    tr.t('dailyStreak', {
      now: tr.plural('days', currentStreak(model.log, today)),
      best: tr.plural('days', longestStreak(model.log)),
    }),
  );

  // Una mano por juego.
  const hands = el('div', 'daily__hands');
  for (const id of model.hands) {
    const result = model.log[today]?.[id];
    const hand = el('div', id === MOON_HAND_KEY ? 'daily__hand daily__hand--moon' : 'daily__hand');
    const play = button(result?.won ? 'button' : 'button button--primary', '', () => {
      actions.play(id);
    });
    play.append(
      el('span', 'daily__hand-name', model.handName(id)),
      el(
        'span',
        'daily__hand-status',
        result?.won
          ? tr.t('dailyWonIn', { moves: tr.plural('moves', result.moves) })
          : result
            ? tr.t('dailyPlayed')
            : tr.t('dailyNew'),
      ),
    );
    hand.appendChild(play);
    if (result?.won) {
      hand.appendChild(
        button('link-button daily__share', tr.t('dailyShare'), () => {
          actions.share(id);
        }),
      );
    }
    hands.appendChild(hand);
  }

  // Calendario del mes, con navegación (sin pasar del mes actual).
  const [ty = 1970, tm = 1] = today.split('-').map(Number);
  let year = ty;
  let month = tm - 1;
  const cal = el('div', 'calendar');
  const title = el('div', 'calendar__title');
  const prev = button('calendar__nav', '‹', () => {
    month--;
    if (month < 0) {
      month = 11;
      year--;
    }
    draw();
  });
  const next = button('calendar__nav', '›', () => {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    draw();
  });
  prev.setAttribute('aria-label', tr.t('dailyPrevMonth'));
  next.setAttribute('aria-label', tr.t('dailyNextMonth'));
  const monthName = el('span', 'calendar__month');
  monthName.setAttribute('aria-live', 'polite');
  title.append(prev, monthName, next);
  const holder = el('div', '');
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const draw = (): void => {
    // Solo la inicial en mayúscula ("Diciembre de 2026", «Декабрь 2026 г.»).
    const label = monthFormat.format(new Date(year, month, 1));
    monthName.textContent = label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
    next.disabled = year === ty && month === tm - 1;
    holder.replaceChildren(calendar(model, year, month, locale));
  };
  draw();
  cal.append(title, holder, el('p', 'field__hint', tr.t('dailyLegend')));

  view.append(
    heading,
    moon,
    streak,
    hands,
    el('p', 'field__hint daily__note', tr.t('dailyNote')),
    cal,
    button('button cover__back', tr.t('coverBack'), actions.back),
  );
  return view;
}

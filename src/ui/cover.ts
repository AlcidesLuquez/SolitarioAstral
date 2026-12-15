/**
 * Portada al abrir la app: título bilingüe, continuar la partida guardada, empezar una nueva
 * (eligiendo el juego), ir a Opciones, ver las estadísticas guardadas en el dispositivo o el
 * cielo de logros (constelaciones).
 * Todo el DOM se arma con `createElement` y `textContent` (nada de HTML interpolado).
 */
import { formatDuration, splitPlayTime, summarizeStats, type StatsTable } from '../pwa/stats';
import { ACHIEVEMENTS, constellationProgress, type ConstellationId } from '../pwa/achievements';
import type { Translator } from './i18n';
import type { AchievementText } from './i18n/achievements';
import { constellationSvg, skyBackdrop } from './sky';
import { currentStreak, MOON_HAND_KEY, type DailyLog } from '../pwa/daily';
import { specialMoonDay } from '../pwa/moon';
import { dailyView } from './daily-view';
import { challengesView } from './challenges-view';
import type { Records } from '../pwa/records';
import { pathView } from './path-view';
import type { PathProgress } from '../pwa/forest-path';
import { journalView } from './journal-view';
import type { GameRecord } from '../pwa/progress';
import type { WeeklyLog } from '../pwa/weekly';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface CoverModel {
  readonly tr: Translator;
  /** Nombre de la app en el otro idioma (subtítulo). */
  readonly otherTitle: string;
  /** Partida guardada para retomar, o null si no hay una empezada. */
  readonly resume: { readonly variantId: string; readonly moves: number } | null;
  readonly variants: readonly string[];
  readonly currentVariant: string;
  readonly stats: StatsTable;
  readonly variantName: (id: string) => string;
  /** Logro → día en que se consiguió. */
  readonly unlocked: Readonly<Record<string, string>>;
  readonly achievementText: (id: string) => AchievementText;
  readonly constellationName: (id: ConstellationId) => string;
  /** `AAAA-MM-DD` → fecha legible en el idioma actual. */
  readonly formatDay: (day: string) => string;
  /** Manos del día: hoy (`AAAA-MM-DD`, local) y lo jugado. */
  readonly daily: { readonly today: string; readonly log: DailyLog };
  readonly records: Records;
  readonly path: PathProgress;
  readonly journal: readonly GameRecord[];
  readonly weekly: WeeklyLog;
  /** Aviso de copias: recordar guardar una, o que se recuperaron datos dañados. */
  readonly notice: 'remind' | 'recovered' | null;
}

export interface CoverActions {
  readonly continueGame: () => void;
  readonly newGame: (variantId: string) => void;
  readonly openOptions: () => void;
  /** Guarda el archivo de copia; false si se canceló. */
  readonly saveBackup: () => Promise<boolean>;
  readonly dismissNotice: () => void;
  readonly playDaily: (variantId: string) => void;
  readonly playChallenge: (id: string) => void;
  readonly playPath: (level: number) => void;
  readonly replayRecord: (record: GameRecord) => void;
  readonly shareDaily: (variantId: string, day: string) => Promise<'shared' | 'copied' | 'failed'>;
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

function svgEl(tag: string, attrs: Readonly<Record<string, string>>): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}

/** El emblema de la pantalla de inicio: árbol-runa dentro de un círculo de estrellas. */
function emblem(): SVGElement {
  const svg = svgEl('svg', {
    class: 'cover__emblem',
    viewBox: '0 0 100 140',
    'aria-hidden': 'true',
  });
  svg.append(
    svgEl('circle', { class: 'cover__emblem-ring', cx: '50', cy: '70', r: '44' }),
    svgEl('path', {
      class: 'cover__emblem-tree',
      d: 'M50 30 L50 110 M50 54 L30 36 M50 54 L70 36 M50 86 L30 104 M50 86 L70 104',
    }),
    svgEl('path', {
      class: 'cover__emblem-star',
      d: 'M0 -5 Q0.7 -0.7 5 0 Q0.7 0.7 0 5 Q-0.7 0.7 -5 0 Q-0.7 -0.7 0 -5 Z',
      transform: 'translate(50 70) scale(3)',
    }),
  );
  return svg;
}

function heart(): SVGElement {
  const svg = svgEl('svg', { class: 'cover__heart', viewBox: '0 0 20 18', 'aria-hidden': 'true' });
  svg.appendChild(
    svgEl('path', {
      d: 'M10 17.5 C4 13 0.5 9.6 0.5 5.6 A4.9 4.9 0 0 1 10 3.6 A4.9 4.9 0 0 1 19.5 5.6 C19.5 9.6 16 13 10 17.5 Z',
      fill: 'currentColor',
    }),
  );
  return svg;
}

function title(model: CoverModel): HTMLElement {
  const header = el('header', 'cover__header');
  const h1 = el('h1', 'cover__title', model.tr.t('appTitle'));
  h1.appendChild(heart());
  const sub = el('p', 'cover__subtitle', model.otherTitle);
  sub.appendChild(heart());
  header.append(emblem(), h1, sub);
  return header;
}

interface CoverViews {
  readonly stats: () => void;
  readonly achievements: () => void;
  readonly daily: () => void;
  readonly challenges: () => void;
  readonly path: () => void;
  readonly journal: () => void;
}

/** Aviso discreto sobre las copias de seguridad. */
function noticeCard(model: CoverModel, actions: CoverActions): HTMLElement {
  const { tr } = model;
  const remind = model.notice === 'remind';
  const card = el('section', 'cover__stats-card cover__notice');
  const row = el('div', 'backup__actions');
  if (remind) {
    row.appendChild(
      button('button', tr.t('backupSave'), () => {
        void actions.saveBackup().then((saved) => {
          if (saved) card.remove();
        });
      }),
    );
  }
  row.appendChild(
    button('link-button', tr.t(remind ? 'backupLater' : 'backupGotIt'), () => {
      actions.dismissNotice();
      card.remove();
    }),
  );
  card.append(
    el('p', 'cover__notice-text', tr.t(remind ? 'backupRemind' : 'backupRecovered')),
    row,
  );
  return card;
}

function menuView(model: CoverModel, actions: CoverActions, views: CoverViews): HTMLElement {
  const { tr } = model;
  const menu = el('div', 'cover__menu');
  if (model.resume) {
    const resume = model.resume;
    const cont = button('button button--primary cover__continue', '', actions.continueGame);
    cont.append(
      el('span', 'cover__continue-label', tr.t('coverContinue')),
      el(
        'span',
        'cover__continue-detail',
        `${model.variantName(resume.variantId)} · ${tr.plural('moves', resume.moves)}`,
      ),
    );
    menu.appendChild(cont);
  }
  if (model.notice) menu.appendChild(noticeCard(model, actions));
  const streak = currentStreak(model.daily.log, model.daily.today);
  const daily = button('button cover__daily', '', views.daily);
  daily.append(
    el('span', 'cover__daily-label', `☾ ${tr.t('dailyTitle')}`),
    el('span', 'cover__daily-detail', tr.t('dailyCoverDetail', { n: tr.plural('days', streak) })),
  );
  // Secciones: jugar, retos y progreso; las opciones al final.
  menu.appendChild(el('h3', 'cover__group-title', tr.t('coverPlay')));
  menu.appendChild(daily);
  const group = el('div', 'cover__new');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-labelledby', 'cover-new-label');
  const label = el('div', 'cover__label', tr.t('startNew'));
  label.id = 'cover-new-label';
  const games = el('div', 'cover__games');
  for (const id of model.variants) {
    const primary = model.resume === null && id === model.currentVariant;
    games.appendChild(
      button(primary ? 'button button--primary' : 'button', model.variantName(id), () => {
        actions.newGame(id);
      }),
    );
  }
  group.append(label, games);
  const got = ACHIEVEMENTS.filter((a) => a.id in model.unlocked).length;
  const sky = button('button cover__sky-button', '', views.achievements);
  sky.append(
    el('span', '', tr.t('coverAchievements')),
    el(
      'span',
      'cover__sky-count',
      tr.t('achievementsCount', { got: String(got), total: String(ACHIEVEMENTS.length) }),
    ),
  );
  const adventures = el('div', 'cover__more cover__more--two');
  adventures.append(
    button('button', tr.t('pathTitle'), views.path),
    button('button', tr.t('challengesTitle'), views.challenges),
  );
  const progress = el('div', 'cover__more');
  progress.append(
    sky,
    button('button', tr.t('stats'), views.stats),
    button('button', tr.t('journalTitle'), views.journal),
  );
  const options = button('button cover__options', tr.t('menu'), actions.openOptions);
  menu.append(
    group,
    el('h3', 'cover__group-title', tr.t('coverAdventures')),
    adventures,
    el('h3', 'cover__group-title', tr.t('coverProgress')),
    progress,
    options,
  );
  return menu;
}

/** "3 h 25 min" o "25 min". */
function playTime(tr: Translator, ms: number): string {
  const { hours, minutes } = splitPlayTime(ms);
  return hours > 0
    ? tr.t('playTimeHours', { h: String(hours), m: String(minutes) })
    : tr.t('playTimeMinutes', { m: String(minutes) });
}

function statsView(model: CoverModel, back: () => void): HTMLElement {
  const { tr } = model;
  const view = el('section', 'cover__stats');
  view.setAttribute('aria-labelledby', 'cover-stats-title');
  const heading = el('h2', 'cover__stats-title', tr.t('stats'));
  heading.id = 'cover-stats-title';
  view.appendChild(heading);
  const summaries = summarizeStats(model.stats, model.variants);
  if (summaries.length === 0) {
    view.appendChild(el('p', 'field__hint', tr.t('coverStatsEmpty')));
  } else {
    const total = summaries.reduce((sum, s) => sum + s.playTimeMs, 0);
    const line = el('p', 'cover__total');
    line.append(
      el('span', 'cover__total-label', tr.t('statsTotalPlayTime')),
      el('span', 'cover__total-value', playTime(tr, total)),
    );
    view.appendChild(line);
  }
  const none = '—';
  for (const s of summaries) {
    const card = el('div', 'cover__stats-card');
    const name = el('h3', 'cover__stats-game', model.variantName(s.variant));
    if (s.practice) name.appendChild(el('span', 'cover__stats-tag', tr.t('verifiedBadge')));
    const list = el('dl', 'stats__list');
    const rate = `${String(Math.round((s.won / s.played) * 100))} %`;
    const rows: readonly (readonly [string, string])[] = [
      [tr.t('statsPlayed'), String(s.played)],
      [tr.t('statsWon'), String(s.won)],
      [tr.t('statsWinRate'), rate],
      [tr.t('statsBestStreak'), String(s.bestStreak)],
      [tr.t('statsBestTime'), s.bestTimeMs === null ? none : formatDuration(s.bestTimeMs)],
      [tr.t('statsBestMoves'), s.bestMoves === null ? none : String(s.bestMoves)],
      [tr.t('statsPlayTime'), playTime(tr, s.playTimeMs)],
    ];
    for (const [key, value] of rows) {
      const row = el('div', 'stats__row');
      row.append(el('dt', '', key), el('dd', '', value));
      list.appendChild(row);
    }
    // El tiempo jugado ("12 h 30 min") es más largo: ocupa todo el ancho.
    list.lastElementChild?.classList.add('stats__row--wide');
    card.append(name, list);
    view.appendChild(card);
  }
  view.append(
    el('p', 'field__hint', tr.t('coverStatsLocal')),
    button('button cover__back', tr.t('coverBack'), back),
  );
  return view;
}

/** Cielo de logros: una tarjeta por constelación; tocar una estrella cuenta qué es. */
function achievementsView(model: CoverModel, back: () => void): HTMLElement {
  const { tr } = model;
  const view = el('section', 'cover__achievements');
  view.setAttribute('aria-labelledby', 'cover-achievements-title');
  const heading = el('h2', 'cover__stats-title', tr.t('coverAchievements'));
  heading.id = 'cover-achievements-title';
  const got = ACHIEVEMENTS.filter((a) => a.id in model.unlocked).length;
  view.append(
    heading,
    el(
      'p',
      'cover__sky-total',
      tr.t('achievementsCount', { got: String(got), total: String(ACHIEVEMENTS.length) }),
    ),
  );
  const secretOf = new Map(ACHIEVEMENTS.map((a) => [a.id, a.secret]));
  const grid = el('div', 'cover__sky-grid');
  for (const progress of constellationProgress(model.unlocked)) {
    const card = el('div', progress.complete ? 'cover__sky-card is-complete' : 'cover__sky-card');
    const head = el('h3', 'cover__sky-name', model.constellationName(progress.id));
    head.appendChild(
      el(
        'span',
        'cover__sky-progress',
        `${String(progress.got)}/${String(progress.achievements.length)}`,
      ),
    );
    const detail = el('p', 'cover__sky-detail', tr.t('achievementTapHint'));
    detail.setAttribute('aria-live', 'polite');
    const hidden = (id: string): boolean => secretOf.get(id) === true && !(id in model.unlocked);
    const svg = constellationSvg(progress, model.unlocked, {
      label: (id, lit) =>
        hidden(id)
          ? tr.t('achievementSecretName')
          : `${model.achievementText(id).name}: ${lit ? tr.t('achievementGot') : tr.t('achievementPending')}`,
      onSelect: (id) => {
        const day = model.unlocked[id];
        const text = model.achievementText(id);
        const name = el(
          'strong',
          'cover__sky-detail-name',
          hidden(id) ? tr.t('achievementSecretName') : text.name,
        );
        const desc = hidden(id) ? tr.t('achievementSecretDesc') : text.desc;
        const when =
          day === undefined
            ? tr.t('achievementPending')
            : tr.t('achievementUnlockedOn', { date: model.formatDay(day) });
        detail.replaceChildren(
          name,
          document.createTextNode(` ${desc} `),
          el('span', 'cover__sky-when', when),
        );
        for (const star of svg.querySelectorAll('.sky__star')) {
          star.classList.toggle('is-selected', star.getAttribute('data-achievement') === id);
        }
      },
    });
    card.append(head, svg, detail);
    grid.appendChild(card);
  }
  view.append(grid, button('button cover__back', tr.t('coverBack'), back));
  return view;
}

/** Llena el diálogo de la portada; la vista de estadísticas reemplaza al menú y vuelve. */
export function renderCover(
  dialog: HTMLDialogElement,
  model: CoverModel,
  actions: CoverActions,
): void {
  // El mismo cielo vivo que la mesa, detrás de la portada.
  const sky = (): HTMLElement => skyBackdrop(constellationProgress(model.unlocked), model.unlocked);
  const showMenu = (): void => {
    const body = el('div', 'cover__body');
    body.append(
      title(model),
      menuView(model, actions, {
        stats: showStats,
        achievements: showAchievements,
        daily: showDaily,
        challenges: showChallenges,
        path: showPath,
        journal: showJournal,
      }),
    );
    dialog.replaceChildren(sky(), body);
    dialog.querySelector<HTMLButtonElement>('.button--primary')?.focus();
  };
  const showStats = (): void => {
    const body = el('div', 'cover__body');
    body.append(statsView(model, showMenu));
    dialog.replaceChildren(sky(), body);
    dialog.querySelector<HTMLButtonElement>('.cover__back')?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  };
  const showAchievements = (): void => {
    const body = el('div', 'cover__body cover__body--wide');
    body.append(achievementsView(model, showMenu));
    dialog.replaceChildren(sky(), body);
    dialog.querySelector<HTMLButtonElement>('.cover__back')?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  };
  const showPath = (): void => {
    const body = el('div', 'cover__body');
    body.append(
      pathView(
        {
          tr: model.tr,
          progress: model.path,
          variantName: model.variantName,
          formatDuration,
        },
        { play: actions.playPath, back: showMenu },
      ),
    );
    dialog.replaceChildren(sky(), body);
    const next = dialog.querySelector<SVGGElement>('.path-map__node.is-open');
    if (next) next.focus({ preventScroll: true });
    else dialog.querySelector<HTMLButtonElement>('.cover__back')?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  };
  const showJournal = (): void => {
    const body = el('div', 'cover__body');
    body.append(
      journalView(
        {
          tr: model.tr,
          journal: model.journal,
          weekly: model.weekly,
          today: model.daily.today,
          variantName: model.variantName,
          formatDuration,
          formatDay: model.formatDay,
        },
        { replay: actions.replayRecord, back: showMenu },
      ),
    );
    dialog.replaceChildren(sky(), body);
    dialog.querySelector<HTMLButtonElement>('.cover__back')?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  };
  const showChallenges = (): void => {
    const body = el('div', 'cover__body');
    body.append(
      challengesView(
        {
          tr: model.tr,
          records: model.records,
          variants: model.variants,
          variantName: model.variantName,
          formatDuration,
        },
        { play: actions.playChallenge, back: showMenu },
      ),
    );
    dialog.replaceChildren(sky(), body);
    dialog.querySelector<HTMLButtonElement>('.challenges .button--primary, .cover__back')?.focus({
      preventScroll: true,
    });
    dialog.scrollTop = 0;
  };
  const showDaily = (): void => {
    const body = el('div', 'cover__body');
    body.append(
      dailyView(
        {
          tr: model.tr,
          today: model.daily.today,
          log: model.daily.log,
          hands: specialMoonDay(model.daily.today)
            ? [...model.variants, MOON_HAND_KEY]
            : model.variants,
          handName: (id) =>
            id === MOON_HAND_KEY
              ? model.tr.t(
                  specialMoonDay(model.daily.today) === 'new' ? 'moonHandNew' : 'moonHandFull',
                )
              : model.variantName(id),
        },
        {
          play: actions.playDaily,
          share: (variantId) => {
            void actions.shareDaily(variantId, model.daily.today).then((how) => {
              if (how !== 'copied') return;
              for (const b of dialog.querySelectorAll<HTMLButtonElement>('.daily__share')) {
                b.textContent = model.tr.t('dailyShared');
              }
            });
          },
          back: showMenu,
        },
      ),
    );
    dialog.replaceChildren(sky(), body);
    dialog.querySelector<HTMLButtonElement>('.daily .button--primary, .cover__back')?.focus({
      preventScroll: true,
    });
    dialog.scrollTop = 0;
  };
  showMenu();
}

/**
 * Aplicación: une sesión de juego, renderer, interacción y controles. Todo el texto visible sale
 * del traductor (español / ruso).
 */
import {
  blockedLadders,
  freeCellRules,
  formatSeed,
  klondikeRules,
  parseSeed,
  spiderRules,
  yukonRules,
  scorpionRules,
  variantRegistry,
  explainIllegal,
} from '../engine';
import { LOCALES } from '../design/labels';
import { Board, type RenderMode } from './board';
import { createTranslator, type Locale, type MessageKey, type Translator } from './i18n';
import { icon, type IconName } from './icons';
import { attachInput } from './input';
import { attachKeyboard } from './keyboard';
import { buildInfo, commitUrl, shortCommit } from './build-info';
import { renderCover } from './cover';
import { HELP, helpFor } from './i18n/help';
import { randomSeed } from './seed';
import { SolverClient } from './solver-client';
import { createSounds } from './sound';
import { createSession, type Session, type SessionInit, type Step } from './session';
import { optionFields } from './variant-options';
import { parseSavedGame, type SavedGame } from '../pwa/saved-game';
import {
  dailySeed,
  MOON_HAND_KEY,
  MOON_HANDS,
  parseDailyLog,
  recordDaily,
  type DailyLog,
} from '../pwa/daily';
import { moonPhaseForDay, specialMoonDay } from '../pwa/moon';
import {
  hemisphereFromTimeZone,
  seasonOf,
  solarEventKind,
  solarEventOn,
  type Hemisphere,
} from '../pwa/seasons';
import { moonIcon } from './moon-icon';
import { createAmbient } from './ambient';
import { parseWeeklyLog, recordWeek, type WeeklyLog } from '../pwa/weekly';
import type { CelebrationShape } from './board';
import { brokenRule, challengeById, type Challenge } from '../pwa/challenges';
import { score } from '../pwa/score';
import { addBest, addChallenge, parseRecords, type Records } from '../pwa/records';
import {
  completePathLevel,
  FOREST_PATH,
  isLevelOpen,
  parsePathProgress,
  type PathProgress,
} from '../pwa/forest-path';
import { collectionField, collectionItemName } from './collection-view';
import {
  BACKS,
  effectiveChoice,
  newlyCollected,
  ORLAS,
  REQUIREMENTS,
  TABLES,
} from '../pwa/collection';
import { moonName } from './daily-view';
import { NORMAL_MODE, type GameMode } from '../pwa/game-mode';
import { parseSettings, type Settings } from '../pwa/settings';
import {
  EMPTY_STATS,
  addPlayTime,
  formatDuration,
  parseStatsTable,
  recordLoss,
  recordPlayed,
  recordWin,
  statsKey,
  type Stats,
  type StatsTable,
} from '../pwa/stats';
import { isRecord as isPlainRecord, type KeyValueStore } from '../pwa/storage';
import {
  applyBackup,
  createBackup,
  daysSince,
  KEY_BACKUP_META,
  parseBackupMeta,
  PRE_RESTORE,
  shouldRemind,
  summarize,
  type Backup,
  type BackupMeta,
} from '../pwa/backup';
import { offerBackupFile } from '../pwa/backup-file';
import { requestPersistence, type SnapshotStore } from '../pwa/snapshots';
import { backupField } from './backup-view';
import {
  completedBy,
  constellationProgress,
  evaluateAchievements,
  type ConstellationId,
} from '../pwa/achievements';
import {
  addRecord,
  localDay,
  parseProgress,
  unlock,
  type GameRecord,
  type Progress,
} from '../pwa/progress';
import { ACHIEVEMENT_TEXT, achievementText } from './i18n/achievements';
import { constellationSvg, skyBackdrop } from './sky';

/** Claves de almacenamiento (con el prefijo versionado de `storage.ts`). */
const KEY_GAME = 'game';
const KEY_SETTINGS = 'settings';
const KEY_STATS = 'stats';
const KEY_PROGRESS = 'progress';
const KEY_DAILY = 'daily';
const KEY_RECORDS = 'records';
const KEY_PATH = 'path';
const KEY_WEEKLY = 'weekly';
/** Pausa entre jugadas de la repetición de la victoria. */
const REPLAY_STEP_MS = 200;

/** Tiempo máximo para encontrar una mano ganable; después se reparte una sin verificar. */
const WINNABLE_TIME_LIMIT_MS = 6000;
/** Tiempo para buscar una pista; si no aparece una solución, se sugiere el mejor move. */
const HINT_TIME_LIMIT_MS = 1500;
const TOAST_MS = 2800;
/** El tiempo jugado se suma a las estadísticas de a tramos de al menos un segundo. */
const PLAY_TIME_STEP_MS = 1000;

function sessionFor(variantId: string, init: SessionInit): Session {
  switch (variantId) {
    case 'freecell':
      return createSession(freeCellRules, init);
    case 'spider':
      return createSession(spiderRules, init);
    case 'yukon':
      return createSession(yukonRules, init);
    case 'scorpion':
      return createSession(scorpionRules, init);
    case 'klondike':
    default:
      return createSession(klondikeRules, init);
  }
}

/** Nombre de una variante del registro en el idioma actual. */
/** `AAAA-MM-DD` (día local) → "14 de diciembre de 2026" / "14 декабря 2026 г.". */
function formatDay(day: string, locale: Locale): string {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, d),
  );
}

function variantName(tr: Translator, id: string): string {
  // Cada id del registro tiene su clave `variant.<id>` en es.ts y ru.ts (lo verifica un test).
  return tr.t(`variant.${id}` as MessageKey);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

interface ControlButton {
  readonly button: HTMLButtonElement;
  readonly label: HTMLSpanElement;
  readonly key: MessageKey;
}

export class App {
  private tr: Translator;
  private session: Session;
  private readonly board: Board;
  private readonly root: HTMLElement;
  private readonly statusVariant = el('span', 'status__variant');
  private readonly statusSeed = el('span', 'status__seed');
  /** "✦ práctica": botón que abre las reglas y consejos del juego. */
  private readonly statusBadge = el('button', 'status__badge');
  private readonly statusMoves = el('span', 'status__moves');
  private readonly statusTimer = el('span', 'status__timer');
  private readonly statusScore = el('span', 'status__score');
  private readonly completeButton = el('button', 'complete-button');
  private readonly toast = el('div', 'toast');
  /** Región invisible que lee el lector de pantalla al mover el cursor del teclado. */
  private readonly announcer = el('div', 'visually-hidden');
  private toastTimer = 0;
  private readonly sounds = createSounds();
  private hintPending = false;
  private readonly controls = new Map<string, ControlButton>();
  private readonly sheet = el('dialog', 'sheet');
  private readonly help = el('dialog', 'sheet help');
  private readonly victory = el('div', 'victory');
  /** Portada al abrir: continuar, nueva partida, opciones o estadísticas. */
  private readonly cover = el('dialog', 'cover table');
  private pending: number[] = [];
  private pendingFinal: { step: Step } | null = null;
  private resizeFrame = 0;
  private readonly store: KeyValueStore;
  private settings: Settings;
  private stats: StatsTable;
  /** Registro de partidas y logros (v2). */
  private progress: Progress;
  /** Manos del día jugadas (v2). */
  private dailyLog: DailyLog;
  /** Récords por juego y desafíos superados (v2). */
  private records: Records;
  /** Tramos superados del camino del bosque (v2). */
  private pathProgress: PathProgress;
  /** Partidas por semana (v2). */
  private weekly: WeeklyLog;
  private backupMeta: BackupMeta;
  /** Se restauró una copia y la página se está recargando: no hay que guardar encima. */
  private leaving = false;
  private readonly ambient = createAmbient(() => this.sounds.output());
  /** Repetición de la victoria en curso (temporizador). */
  private replayTimer: number | null = null;
  /** Regla del desafío ya rota en esta partida (se avisa una sola vez). */
  private challengeBroken = false;
  /** Resultado de la última victoria, para el panel: puntaje, récord y desafío. */
  private lastResult: {
    score: number;
    record: boolean;
    challenge: boolean;
    path: boolean;
  } | null = null;
  /** Modo de la partida en curso: normal, del día, desafío o camino. */
  private mode: GameMode = NORMAL_MODE;
  /** Deshacer y pistas de la partida actual (para los logros). */
  private undos = 0;
  private hints = 0;
  /** Logros que desbloqueó la última victoria (se muestran en el panel). */
  private recentUnlocks: readonly string[] = [];
  /** Logros desbloqueados al abrir (por progreso anterior): se avisan al cerrar la portada. */
  private startupUnlocks: readonly string[] = [];
  /** Fondo vivo: las constelaciones de logros en el cielo de la mesa. */
  private skyLayer: HTMLElement = el('div', 'sky-backdrop');
  private readonly seasonLayer = el('div', 'season-layer');
  private readonly statusSky = el('span', 'status__sky');
  /** Estado de la partida para estadísticas y reloj (se guarda junto con los moves). */
  private counted = false;
  private recordedWin = false;
  private elapsedMs = 0;
  /** Parte de `elapsedMs` ya sumada al tiempo jugado de las estadísticas. */
  private creditedMs = 0;
  private runningSince: number | null = null;
  /** La mano actual se verificó como ganable. */
  private verified = false;
  private readonly solver = new SolverClient();
  /** Búsqueda de mano ganable en curso (el número invalida respuestas viejas). */
  private searchToken = 0;
  private searching = false;

  constructor(
    root: HTMLElement,
    store: KeyValueStore,
    detectedLocale: Locale,
    private readonly snapshots: SnapshotStore,
    /** Al abrir se recuperaron datos dañados desde una copia interna (se avisa en la portada). */
    private recovered: boolean,
  ) {
    this.root = root;
    this.store = store;
    this.settings = parseSettings(store.read(KEY_SETTINGS));
    this.stats = parseStatsTable(store.read(KEY_STATS));
    this.progress = parseProgress(store.read(KEY_PROGRESS));
    this.dailyLog = parseDailyLog(store.read(KEY_DAILY));
    this.records = parseRecords(store.read(KEY_RECORDS));
    this.pathProgress = parsePathProgress(store.read(KEY_PATH));
    this.weekly = parseWeeklyLog(store.read(KEY_WEEKLY));
    this.backupMeta = parseBackupMeta(store.read(KEY_BACKUP_META));
    const locale = this.settings.locale ?? detectedLocale;
    this.tr = createTranslator(locale);
    document.documentElement.lang = locale;

    const status = el('header', 'status');
    this.statusSky.setAttribute('role', 'img');
    status.append(
      this.statusSky,
      this.statusVariant,
      this.statusSeed,
      this.statusBadge,
      this.statusMoves,
      this.statusScore,
      this.statusTimer,
    );
    const boardHost = el('main', 'board-host');
    const nav = el('nav', 'controls');
    root.append(status, boardHost, nav, this.sheet, this.help, this.victory, this.cover);
    root.prepend(this.seasonLayer, this.skyLayer);
    this.refreshSky();
    this.refreshAmbience();
    this.statusBadge.type = 'button';
    this.statusBadge.addEventListener('click', () => {
      this.openHelp(this.session.variantId);
    });
    this.help.addEventListener('click', (event) => {
      if (event.target === this.help) this.help.close(); // toque fuera de la hoja
    });

    this.board = new Board(boardHost, this.tr);
    this.board.setLargeIndices(this.settings.largeIndices);
    this.board.setDimmer(this.settings.dimBlocked ? blockedLadders : null);
    this.applyCosmetics();
    this.sounds.setEnabled(this.settings.sound);
    this.sounds.setVolume(this.settings.volume);
    // iOS solo deja arrancar audio con un gesto: el ambiente guardado como activo vuelve con el
    // primer toque.
    document.addEventListener(
      'pointerdown',
      () => {
        if (this.settings.ambientSound) this.ambient.setEnabled(true);
      },
      { once: true },
    );
    this.completeButton.type = 'button';
    this.completeButton.hidden = true;
    this.completeButton.addEventListener('click', () => {
      this.step(this.session.autoComplete());
    });
    this.toast.setAttribute('role', 'status');
    this.toast.setAttribute('aria-live', 'polite');
    this.announcer.setAttribute('aria-live', 'polite');
    boardHost.append(this.completeButton, this.toast, this.announcer);
    // El reloj de la barra se actualiza solo si está visible.
    window.setInterval(() => {
      if (this.settings.showTimer && document.visibilityState === 'visible') this.updateTimer();
    }, 1000);
    this.session = this.resumeOrStart(parseSavedGame(store.read(KEY_GAME)));

    this.addControl(nav, 'newGame', 'newGame', () => {
      this.newRandomGame();
    });
    this.addControl(nav, 'undo', 'undo', () => {
      this.undo();
    });
    this.addControl(nav, 'redo', 'redo', () => {
      this.step(this.session.redo());
    });
    this.addControl(nav, 'hint', 'hint', () => {
      this.requestHint();
    });
    this.addControl(nav, 'menu', 'menu', () => {
      this.openSheet();
    });

    attachInput(this.board, {
      session: () => this.session,
      play: (step, mode) => {
        this.play(step, mode);
      },
      interrupt: () => {
        this.flushPending();
        this.stopReplay();
      },
      illegal: (fromPileId, index, toPileId) => {
        this.explainIllegal(fromPileId, index, toPileId);
      },
    });

    new ResizeObserver(() => {
      cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => {
        this.board.render(this.session.state, this.session.layout, 'instant');
      });
    }).observe(this.board.element);

    attachKeyboard(this.board, {
      session: () => this.session,
      play: (step) => {
        this.play(step, 'animate');
      },
      interrupt: () => {
        this.flushPending();
      },
      hint: () => {
        this.requestHint();
      },
      announce: (text) => {
        this.announcer.textContent = text;
      },
      blocked: () => this.sheet.open || this.help.open || this.cover.open,
    });

    // Deshacer: Ctrl+Z (Cmd+Z). Rehacer: Ctrl+Shift+Z o Ctrl+Y.
    document.addEventListener('keydown', (event) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        this.sheet.open ||
        this.help.open ||
        this.cover.open
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) this.step(this.session.redo());
      else this.undo();
    });

    // Al pasar a segundo plano se pausa el reloj y se guarda (iOS puede cerrar la app ahí).
    document.addEventListener('visibilitychange', () => {
      this.syncClock();
      this.ambient.setPaused(document.hidden);
      if (!document.hidden) this.refreshAmbience(); // pudo cambiar el día
      this.save();
    });
    window.addEventListener('pagehide', () => {
      this.save();
    });

    this.sheet.addEventListener('click', (event) => {
      // Tocar fuera del contenido (el fondo del diálogo) lo cierra.
      if (event.target === this.sheet) this.sheet.close();
    });

    // Esc en la portada: seguir con lo que hay en la mesa.
    this.cover.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.closeCover();
    });

    this.updateTexts();
    this.board.render(this.session.state, this.session.layout, 'instant');
    this.updateStatus();
    // Logros acumulativos que ya se cumplían con el progreso guardado (por ejemplo, de la 1.x).
    this.startupUnlocks = this.checkAchievements(null);
    this.takeSnapshot();
    if (summarize(this.currentBackup(false)).played > 0) void requestPersistence();
    this.openCover();
  }

  private undo(): void {
    if (this.challenge()?.rules.noUndo) return; // el desafío no deja deshacer
    const step = this.session.undo();
    if (!step) return;
    this.undos++;
    this.step(step);
    this.announceUnlocks(this.checkAchievements(null));
  }

  /* ---------------- Progreso y logros ---------------- */

  /** Evalúa los logros, guarda los nuevos y los devuelve. */
  private checkAchievements(record: GameRecord | null): readonly string[] {
    const ids = evaluateAchievements(
      {
        record,
        stats: this.stats,
        journal: this.progress.journal,
        live: { undos: this.undos, hints: this.hints },
        daily: this.dailyLog,
      },
      this.progress.unlocked,
    );
    if (ids.length > 0) {
      this.progress = unlock(this.progress, ids, localDay(new Date()));
      this.store.write(KEY_PROGRESS, this.progress);
      this.refreshSky();
    }
    return ids;
  }

  /** Reverso, orla y fondo elegidos, si están desbloqueados (si no, los de base). */
  private applyCosmetics(): void {
    document.documentElement.dataset['speed'] = this.settings.animationSpeed;
    const unlocked = this.progress.unlocked;
    const back = effectiveChoice(BACKS, REQUIREMENTS.back, this.settings.back, unlocked);
    const orla = effectiveChoice(ORLAS, REQUIREMENTS.orla, this.settings.orla, unlocked);
    const table = effectiveChoice(TABLES, REQUIREMENTS.table, this.settings.table, unlocked);
    document.body.dataset['table'] = table;
    this.board.setCosmetics(back, orla);
  }

  /** Redibuja el fondo con las estrellas encendidas según los logros. */
  private refreshSky(): void {
    const unlocked = this.progress.unlocked;
    const next = skyBackdrop(constellationProgress(unlocked), unlocked);
    this.skyLayer.replaceWith(next);
    this.skyLayer = next;
  }

  /** Registra la partida (ganada o abandonada) y evalúa los logros. */
  private finishGame(won: boolean): readonly string[] {
    const record: GameRecord = {
      variant: this.session.variantId,
      options: this.session.options,
      seed: this.session.seed,
      practice: this.verified,
      won,
      moves: this.session.state.moveCount,
      timeMs: Math.round(this.currentElapsed()),
      undos: this.undos,
      hints: this.hints,
      day: localDay(new Date()),
    };
    this.progress = addRecord(this.progress, record);
    this.store.write(KEY_PROGRESS, this.progress);
    this.weekly = recordWeek(this.weekly, record.day, record.variant, won);
    this.store.write(KEY_WEEKLY, this.weekly);
    this.lastResult = null;
    if (won) {
      const points = this.liveScore();
      const best = { score: points, moves: record.moves, timeMs: record.timeMs, day: record.day };
      const [records, isRecord] = addBest(this.records, record.variant, best);
      const challenge = this.challenge();
      const passed = challenge !== null && !this.checkChallenge(true);
      this.records = challenge && passed ? addChallenge(records, challenge.id, best) : records;
      this.store.write(KEY_RECORDS, this.records);
      this.lastResult = { score: points, record: isRecord, challenge: passed, path: false };
      if (this.mode.kind === 'path') {
        this.pathProgress = completePathLevel(this.pathProgress, this.mode.level, {
          moves: record.moves,
          timeMs: record.timeMs,
        });
        this.store.write(KEY_PATH, this.pathProgress);
        this.lastResult = { ...this.lastResult, path: true };
      }
    }
    if (this.mode.kind === 'daily') {
      const key = this.mode.moon ? MOON_HAND_KEY : record.variant;
      this.dailyLog = recordDaily(this.dailyLog, this.mode.day, key, {
        won,
        moves: record.moves,
        timeMs: record.timeMs,
      });
      this.store.write(KEY_DAILY, this.dailyLog);
    }
    const unlocked = this.checkAchievements(record);
    this.takeSnapshot();
    return unlocked;
  }

  /* ---------------- Copias de seguridad ---------------- */

  private currentBackup(withGame: boolean): Backup {
    return createBackup(this.store, new Date(), withGame);
  }

  /** Copia interna del día (solo si ya hay algo para perder). */
  private takeSnapshot(): void {
    const backup = this.currentBackup(false);
    if (summarize(backup).played > 0) void this.snapshots.save(backup);
  }

  private writeBackupMeta(meta: BackupMeta): void {
    this.backupMeta = meta;
    this.store.write(KEY_BACKUP_META, meta);
  }

  /** Guarda el archivo de copia; false si se canceló. Llamar directo desde un toque (iOS). */
  private async saveBackupFile(): Promise<boolean> {
    this.save();
    const backup = this.currentBackup(true);
    if ((await offerBackupFile(backup)) === 'cancelled') return false;
    this.markSaved(backup);
    return true;
  }

  private markSaved(backup: Backup): void {
    const { played, constellations } = summarize(backup);
    const savedAt = backup.createdAt;
    this.writeBackupMeta({ savedAt, played, constellations, dismissedAt: null });
  }

  /** Reemplaza todo el progreso por el de la copia y recarga. Antes guarda lo que había. */
  private async restoreBackup(backup: Backup, fromFile: boolean): Promise<boolean> {
    this.save();
    const before = this.currentBackup(false);
    if (summarize(before).played > 0) {
      // Sin esa red no se reemplaza nada.
      if (!(await this.snapshots.put({ id: PRE_RESTORE, backup: before }))) return false;
    }
    if (!applyBackup(this.store, backup)) return false;
    if (fromFile) this.markSaved(backup);
    this.leaving = true;
    location.reload();
    return true;
  }

  private lastSavedText(): string {
    const { savedAt } = this.backupMeta;
    if (savedAt === null) return this.tr.t('backupNever');
    const days = daysSince(savedAt, new Date());
    return days === 0
      ? this.tr.t('backupLastToday')
      : this.tr.t('backupLast', { days: this.tr.plural('days', days) });
  }

  /** "✦ Logro nuevo: …" con los nombres en el idioma actual. */
  private unlockMessage(ids: readonly string[]): string {
    const names = ids.map((id) => achievementText(this.tr.locale, id).name).join(', ');
    return this.tr.t(ids.length === 1 ? 'newAchievement' : 'newAchievements', { names });
  }

  private announceUnlocks(ids: readonly string[]): void {
    if (ids.length === 0) return;
    const after = this.progress.unlocked;
    const before = Object.fromEntries(Object.entries(after).filter(([id]) => !ids.includes(id)));
    const items = newlyCollected(before, after).map((item) =>
      collectionItemName(this.tr, item.kind, item.id),
    );
    const extra =
      items.length > 0 ? ` · ${this.tr.t('collectNew', { names: items.join(', ') })}` : '';
    this.showToast(this.unlockMessage(ids) + extra);
    this.celebrateConstellations(ids);
  }

  /** Si los logros nuevos completaron una constelación, se dibuja sobre la mesa. */
  private celebrateConstellations(ids: readonly string[]): void {
    const done = completedBy(ids, this.progress.unlocked)[0];
    if (done) this.showConstellation(done);
  }

  /** Celebración: la constelación completa aparece, se traza y se desvanece. */
  private showConstellation(id: ConstellationId): void {
    const progress = constellationProgress(this.progress.unlocked).find((c) => c.id === id);
    if (!progress) return;
    const name = ACHIEVEMENT_TEXT[this.tr.locale].constellations[id];
    const overlay = el('div', 'constellation-show');
    overlay.setAttribute('role', 'status');
    overlay.append(
      constellationSvg(progress, this.progress.unlocked, { label: () => '' }),
      el('p', 'constellation-show__name', this.tr.t('constellationComplete', { name })),
    );
    const remove = (): void => {
      overlay.remove();
    };
    overlay.addEventListener('click', remove);
    overlay.addEventListener('animationend', (event) => {
      if (event.target === overlay) remove();
    });
    this.root.appendChild(overlay);
  }

  /* ---------------- Portada ---------------- */

  private openCover(): void {
    this.flushPending();
    this.cover.showModal();
    this.syncClock();
    const tr = this.tr;
    const other = LOCALES.find((l) => l !== tr.locale) ?? tr.locale;
    const state = this.session.state;
    renderCover(
      this.cover,
      {
        tr,
        otherTitle: createTranslator(other).t('appTitle'),
        resume:
          state.moveCount > 0 && state.status === 'playing'
            ? { variantId: this.session.variantId, moves: state.moveCount }
            : null,
        variants: variantRegistry.ids,
        currentVariant: this.session.variantId,
        stats: this.stats,
        variantName: (id) => variantName(tr, id),
        unlocked: this.progress.unlocked,
        achievementText: (id) => achievementText(tr.locale, id),
        constellationName: (id) => ACHIEVEMENT_TEXT[tr.locale].constellations[id],
        formatDay: (day) => formatDay(day, tr.locale),
        daily: { today: localDay(new Date()), log: this.dailyLog },
        records: this.records,
        path: this.pathProgress,
        journal: this.progress.journal,
        weekly: this.weekly,
        notice: this.recovered
          ? 'recovered'
          : shouldRemind(this.backupMeta, summarize(this.currentBackup(false)), new Date())
            ? 'remind'
            : null,
      },
      {
        continueGame: () => {
          this.closeCover();
        },
        newGame: (variantId) => {
          this.cover.close();
          this.announceStartupUnlocks();
          this.startRandomGame(variantId, this.settings.optionsByVariant[variantId]);
        },
        playDaily: (variantId) => {
          this.cover.close();
          this.announceStartupUnlocks();
          this.startDaily(variantId);
        },
        shareDaily: (variantId, day) => this.shareDaily(variantId, day),
        playPath: (level) => {
          this.cover.close();
          this.announceStartupUnlocks();
          this.startPathLevel(level);
        },
        replayRecord: (record) => {
          if (!variantRegistry.ids.includes(record.variant)) return;
          this.cover.close();
          this.announceStartupUnlocks();
          this.newGame(record.variant, record.options, record.seed, record.practice, NORMAL_MODE);
        },
        playChallenge: (id) => {
          this.cover.close();
          this.announceStartupUnlocks();
          this.startChallenge(id);
        },
        saveBackup: () => this.saveBackupFile(),
        dismissNotice: () => {
          if (this.recovered) this.recovered = false;
          else {
            const dismissedAt = new Date().toISOString();
            this.writeBackupMeta({ ...this.backupMeta, dismissedAt });
          }
        },
        openOptions: () => {
          this.cover.close();
          this.syncClock();
          this.openSheet();
        },
      },
    );
  }

  private announceStartupUnlocks(): void {
    this.announceUnlocks(this.startupUnlocks);
    this.startupUnlocks = [];
  }

  /** Cierra la portada sin elegir partida nueva: retoma la guardada o reparte la de la mesa. */
  private closeCover(): void {
    this.cover.close();
    this.announceStartupUnlocks();
    const fresh = this.session.state.moveCount === 0;
    if (fresh && !this.session.restored && !this.verified && this.settings.winnableOnly) {
      // Con el modo práctica, la mano de la mesa no está verificada: se busca una.
      this.startRandomGame(this.session.variantId, this.session.options);
    } else if (fresh) {
      this.board.render(this.session.state, this.session.layout, 'deal');
    }
    this.syncClock();
  }

  private addControl(nav: HTMLElement, id: string, iconName: IconName, onClick: () => void): void {
    const button = el('button', `control control--${id}`);
    button.type = 'button';
    const label = el('span', 'control__label');
    button.append(icon(iconName), label);
    button.addEventListener('click', onClick);
    nav.appendChild(button);
    this.controls.set(id, {
      button,
      label,
      key: iconName === 'menu' ? 'menu' : (id as MessageKey),
    });
  }

  private updateTexts(): void {
    for (const { button, label, key } of this.controls.values()) {
      label.textContent = this.tr.t(key);
      button.setAttribute('aria-label', this.tr.t(key));
    }
    this.root.setAttribute('aria-label', this.tr.t('appTitle'));
    this.refreshAmbience();
    document.title = this.tr.t('appTitle');
  }

  private updateStatus(): void {
    const state = this.session.state;
    this.statusVariant.textContent = variantName(this.tr, this.session.variantId);
    this.statusSeed.textContent = this.searching
      ? this.tr.t('searchingWinnable')
      : this.mode.kind === 'daily'
        ? `${formatSeed(this.session.seed)} · ${this.tr.t('dailyBadge')}`
        : this.mode.kind === 'path'
          ? this.tr.t('pathBadge', { n: String(this.mode.level + 1) })
          : this.mode.kind === 'challenge'
            ? `${formatSeed(this.session.seed)} · ${this.tr.t(this.challengeBroken ? 'challengeBadgeBroken' : 'challengeBadge')}`
            : formatSeed(this.session.seed);
    this.statusBadge.hidden = !this.verified || this.searching;
    this.statusBadge.textContent = `✦ ${this.tr.t('verifiedBadge')}`;
    this.statusBadge.title = this.tr.t('dealVerified');
    this.statusSeed.setAttribute(
      'aria-label',
      `${this.tr.t('seed')}: ${formatSeed(this.session.seed)}`,
    );
    this.statusMoves.textContent = this.tr.plural('moves', state.moveCount);
    const undo = this.controls.get('undo');
    const redo = this.controls.get('redo');
    const rules = this.challenge()?.rules;
    if (undo) undo.button.disabled = !this.session.canUndo() || rules?.noUndo === true;
    if (redo) redo.button.disabled = !this.session.canRedo();
    const hint = this.controls.get('hint');
    if (hint) {
      hint.button.disabled = state.status !== 'playing' || this.searching || rules?.noHint === true;
    }
    this.statusScore.hidden = !this.settings.showScore;
    if (this.settings.showScore) {
      this.statusScore.textContent = this.tr.t('scoreShort', { n: String(this.liveScore()) });
    }
    this.completeButton.hidden = this.searching || !this.session.canAutoComplete();
    this.completeButton.textContent = this.tr.t('complete');
    this.trackProgress();
    this.updateTimer();
  }

  private updateTimer(): void {
    this.statusTimer.hidden = !this.settings.showTimer;
    if (this.settings.showTimer)
      this.statusTimer.textContent = formatDuration(this.currentElapsed());
  }

  private showToast(text: string): void {
    this.toast.textContent = text;
    this.toast.classList.add('is-visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('is-visible');
    }, TOAST_MS);
  }

  /* ---------------- Pista ---------------- */

  /** Pide al solver (en el worker) el próximo move y lo resalta sobre la mesa. */
  private requestHint(): void {
    if (this.searching || this.hintPending || this.session.state.status !== 'playing') return;
    if (this.challenge()?.rules.noHint) return; // el desafío no deja pedir pistas
    this.flushPending();
    const session = this.session;
    const state = session.state;
    this.hintPending = true;
    const button = this.controls.get('hint')?.button;
    button?.setAttribute('aria-busy', 'true');
    void this.solver.hint(state, HINT_TIME_LIMIT_MS).then((result) => {
      this.hintPending = false;
      button?.removeAttribute('aria-busy');
      // La partida cambió mientras se buscaba: la pista ya no sirve.
      if (this.session !== session || session.state !== state || !result) return;
      const view = result.move ? session.describe(result.move) : null;
      if (!view) {
        this.showToast(this.tr.t('noMoves'));
        return;
      }
      if (view.tapPile !== undefined) {
        const size = state.piles.find((p) => p.id === view.tapPile)?.cards.length ?? 0;
        this.board.showHint(view.tapPile, size - 1, null);
      } else {
        const size = state.piles.find((p) => p.id === view.from)?.cards.length ?? 0;
        this.board.showHint(view.from, size - view.count, view.to);
      }
      this.hints++;
      this.announceUnlocks(this.checkAchievements(null));
      if (!result.solved) this.showToast(this.tr.t('hintUnsure'));
    });
  }

  /* ---------------- Persistencia, reloj y estadísticas ---------------- */

  /** Retoma la partida guardada si sigue siendo válida; si no, reparte una nueva. */
  private resumeOrStart(saved: SavedGame | null): Session {
    const autoFoundation = this.settings.autoFoundation;
    if (saved && variantRegistry.ids.includes(saved.variant) && parseSeed(saved.seed)) {
      const session = sessionFor(saved.variant, {
        seed: saved.seed,
        options: saved.options,
        autoFoundation,
        replay: saved,
      });
      if (session.restored && session.state.status === 'playing') {
        this.counted = saved.counted;
        this.recordedWin = saved.recordedWin;
        this.verified = saved.verified;
        this.elapsedMs = saved.elapsedMs;
        this.undos = saved.undos;
        this.hints = saved.hints;
        this.mode = saved.mode;
        // Un desafío ya roto al guardarlo no se vuelve a avisar al abrir.
        const challenge = saved.mode.kind === 'challenge' ? challengeById(saved.mode.id) : null;
        this.challengeBroken =
          challenge !== null &&
          challenge !== undefined &&
          brokenRule(challenge.rules, {
            undos: saved.undos,
            hints: saved.hints,
            moves: session.state.moveCount,
            timeMs: saved.elapsedMs,
          }) !== null;
        this.creditedMs = saved.creditedMs;
        return session;
      }
    }
    const variant = this.settings.variant;
    return sessionFor(variant, {
      seed: randomSeed(),
      options: this.settings.optionsByVariant[variant],
      autoFoundation,
    });
  }

  private currentElapsed(): number {
    return (
      this.elapsedMs + (this.runningSince === null ? 0 : performance.now() - this.runningSince)
    );
  }

  /** El reloj corre desde el primer move, con la app visible y la partida sin terminar. */
  private syncClock(): void {
    const state = this.session.state;
    const shouldRun =
      state.moveCount > 0 &&
      state.status === 'playing' &&
      document.visibilityState === 'visible' &&
      !this.cover.open;
    if (shouldRun && this.runningSince === null) {
      this.runningSince = performance.now();
    } else if (!shouldRun && this.runningSince !== null) {
      this.elapsedMs = this.currentElapsed();
      this.runningSince = null;
    }
  }

  private statsFor(): Stats {
    return this.stats[this.currentStatsKey()] ?? EMPTY_STATS;
  }

  private currentStatsKey(): string {
    return statsKey(this.session.variantId, this.session.options, this.verified);
  }

  private updateStats(change: (stats: Stats) => Stats): void {
    const key = this.currentStatsKey();
    this.stats = { ...this.stats, [key]: change(this.stats[key] ?? EMPTY_STATS) };
    this.store.write(KEY_STATS, this.stats);
  }

  /** Después de cada cambio: reloj, estadísticas (una vez por partida) y guardado. */
  private trackProgress(): void {
    const state = this.session.state;
    // Con la partida ganada ya no se avisa (el panel de victoria lo dice).
    this.checkChallenge(state.status === 'won');
    if (!this.counted && state.moveCount > 0) {
      this.counted = true;
      this.updateStats(recordPlayed);
    }
    this.syncClock();
    if (state.status === 'won' && !this.recordedWin) {
      this.recordedWin = true;
      const time = this.currentElapsed();
      this.updateStats((stats) => recordWin(stats, time, state.moveCount));
      this.recentUnlocks = this.finishGame(true);
    } else {
      // Logros que se cumplen jugando (primera partida, minutos jugados…): se avisan en el momento.
      this.announceUnlocks(this.checkAchievements(null));
    }
    this.save();
  }

  private save(): void {
    if (this.leaving) return;
    this.creditPlayTime();
    if (this.session.state.status === 'won') {
      // Partida terminada: no hay nada que retomar.
      this.store.remove(KEY_GAME);
      return;
    }
    const log = this.session.snapshot();
    const saved: SavedGame = {
      variant: this.session.variantId,
      seed: this.session.seed,
      options: this.session.options,
      moves: log.moves,
      cursor: log.cursor,
      elapsedMs: this.currentElapsed(),
      creditedMs: this.creditedMs,
      counted: this.counted,
      recordedWin: this.recordedWin,
      verified: this.verified,
      undos: this.undos,
      hints: this.hints,
      mode: this.mode,
    };
    this.store.write(KEY_GAME, saved);
  }

  /** Suma a las estadísticas el tiempo jugado desde la última vez (se llama al guardar). */
  private creditPlayTime(): void {
    const delta = this.currentElapsed() - this.creditedMs;
    if (delta < PLAY_TIME_STEP_MS) return;
    this.creditedMs += delta;
    this.updateStats((stats) => addPlayTime(stats, delta));
  }

  private saveSettings(change: Partial<Settings>): void {
    this.settings = { ...this.settings, ...change };
    this.store.write(KEY_SETTINGS, this.settings);
  }

  /** Termina de golpe una secuencia animada pendiente (el input nunca espera animaciones). */
  private flushPending(): void {
    for (const id of this.pending) clearTimeout(id);
    this.pending = [];
    if (this.pendingFinal) {
      this.pendingFinal = null;
      this.board.render(this.session.state, this.session.layout, 'instant');
    }
  }

  private step(step: Step | null): void {
    if (!step) return;
    this.flushPending();
    this.hideVictory();
    this.play(step, 'animate');
  }

  /** Dibuja los estados de un paso: el move y, encadenadas, las subidas automáticas. */
  private play(step: Step, mode: RenderMode): void {
    this.flushPending();
    const [first, ...rest] = step.states;
    if (!first) return;
    this.board.highlight([]); // borra una pista que haya quedado
    this.board.render(first, this.session.layout, mode);
    if (mode !== 'deal') this.sounds.place();
    const interval = this.board.motion().medium * 0.6 + 40;
    if (rest.length > 0 && interval > 40) {
      this.pendingFinal = { step };
      rest.forEach((state, i) => {
        this.pending.push(
          window.setTimeout(
            () => {
              this.board.render(state, this.session.layout, 'animate');
              if (i === rest.length - 1) {
                this.pending = [];
                this.pendingFinal = null;
                this.afterPlay();
              }
            },
            interval * (i + 1),
          ),
        );
      });
    } else {
      if (rest.length > 0) this.board.render(this.session.state, this.session.layout, 'instant');
      this.afterPlay();
    }
    this.updateStatus();
  }

  private afterPlay(): void {
    this.updateStatus();
    if (this.session.state.status === 'won') {
      this.sounds.win();
      void this.board.celebrate(this.celebrationShape()).then(() => {
        this.showVictory();
        this.celebrateConstellations(this.recentUnlocks);
      });
    }
  }

  /**
   * Figura de la celebración según la ocasión: corazón si se completó El Corazón de Diana, luna
   * en las manos del día, aurora en desafíos y en el camino, lluvia de estrellas con un récord y
   * la estrella de siempre en el resto.
   */
  private celebrationShape(): CelebrationShape {
    if (completedBy(this.recentUnlocks, this.progress.unlocked).includes('heart')) return 'heart';
    if (this.mode.kind === 'daily') return 'moon';
    if (this.mode.kind === 'challenge' || this.mode.kind === 'path') return 'aurora';
    if (this.lastResult?.record) return 'starfall';
    return 'star';
  }

  /** Práctica: dice por qué no vale soltar las cartas en esa pila. */
  private explainIllegal(fromPileId: string, index: number, toPileId: string | null): void {
    if (!this.settings.winnableOnly) return;
    if (toPileId === null) {
      this.showToast(this.tr.t('illegal.no-target'));
      return;
    }
    const state = this.session.state;
    const from = state.piles.find((p) => p.id === fromPileId);
    if (!from) return;
    const reason = explainIllegal(state, fromPileId, toPileId, from.cards.length - index);
    if (reason) this.showToast(this.tr.t(`illegal.${reason}`));
  }

  /** Repetición rápida de la partida ganada, desde el reparto. */
  private playReplay(): void {
    const log = this.session.snapshot();
    const replay = sessionFor(this.session.variantId, {
      seed: this.session.seed,
      options: this.session.options,
      autoFoundation: false,
      replay: { moves: log.moves, cursor: 0 },
    });
    this.hideVictory();
    this.stopReplay();
    this.showToast(this.tr.t('replayRunning'));
    this.board.render(replay.state, replay.layout, 'deal');
    const tick = (): void => {
      const step = replay.redo();
      const last = step?.states.at(-1);
      if (!last) {
        this.stopReplay();
        return;
      }
      this.board.render(last, replay.layout, 'animate');
      this.replayTimer = window.setTimeout(tick, REPLAY_STEP_MS);
    };
    this.replayTimer = window.setTimeout(tick, 800);
  }

  /** Corta la repetición (o la termina) y vuelve a la mesa ganada con su panel. */
  private stopReplay(): void {
    if (this.replayTimer === null) return;
    window.clearTimeout(this.replayTimer);
    this.replayTimer = null;
    this.board.render(this.session.state, this.session.layout, 'instant');
    if (this.session.state.status === 'won') this.showVictory();
  }

  /** El desafío en curso, si hay. */
  private challenge(): Challenge | null {
    return this.mode.kind === 'challenge' ? (challengeById(this.mode.id) ?? null) : null;
  }

  /** Revisa las reglas del desafío; avisa la primera vez que se rompe. Devuelve si está roto. */
  private checkChallenge(quiet = false): boolean {
    const challenge = this.challenge();
    if (!challenge) return false;
    const state = this.session.state;
    const broken = brokenRule(challenge.rules, {
      undos: this.undos,
      hints: this.hints,
      moves: state.moveCount,
      timeMs: this.currentElapsed(),
    });
    if (broken && !this.challengeBroken) {
      this.challengeBroken = true;
      if (!quiet)
        this.showToast(
          this.tr.t('challengeBroken', { rule: this.tr.t(`challengeRule.${broken}`) }),
        );
    }
    return this.challengeBroken;
  }

  /** Cartas en las fundaciones (para el puntaje). */
  private foundationCards(): number {
    let n = 0;
    for (const pile of this.session.state.piles) {
      if (pile.kind === 'foundation') n += pile.cards.length;
    }
    return n;
  }

  private liveScore(): number {
    return score({
      variant: this.session.variantId,
      won: this.session.state.status === 'won',
      foundationCards: this.foundationCards(),
      moves: this.session.state.moveCount,
      timeMs: this.currentElapsed(),
      undos: this.undos,
      hints: this.hints,
    });
  }

  /** Juega un tramo del camino del bosque (su semilla curada, ya verificada). */
  private startPathLevel(level: number): void {
    const spec = FOREST_PATH[level];
    if (!spec || spec.seed === '' || !isLevelOpen(this.pathProgress, level)) return;
    this.newGame(spec.variant, spec.options, spec.seed, true, { kind: 'path', level });
  }

  /** Empieza un intento de un desafío (siempre con una mano verificada, si el solver la encuentra). */
  private startChallenge(id: string): void {
    const challenge = challengeById(id);
    if (!challenge) return;
    this.startRandomGame(challenge.variant, challenge.options, { kind: 'challenge', id }, true);
  }

  /** "Nueva": otra mano al azar del mismo juego, con las opciones normales del jugador. */
  private newRandomGame(): void {
    if (this.mode.kind === 'challenge') {
      this.startChallenge(this.mode.id); // otro intento del mismo desafío
      return;
    }
    if (this.mode.kind === 'path') {
      // Tramo ganado: el siguiente; si no, la misma mano otra vez.
      const won = this.session.state.status === 'won';
      const next = won ? this.mode.level + 1 : this.mode.level;
      if (next < FOREST_PATH.length) {
        this.startPathLevel(next);
        return;
      }
    }
    const id = this.session.variantId;
    const options =
      this.mode.kind === 'normal' ? this.session.options : this.settings.optionsByVariant[id];
    this.startRandomGame(id, options);
  }

  /** La mano del día de un juego (con las opciones por defecto, iguales para todos). */
  private startDaily(key: string): void {
    const day = localDay(new Date());
    const moon = specialMoonDay(day);
    if (key === MOON_HAND_KEY && moon) {
      // Luna llena o nueva: la mano especial, con sus propias opciones.
      const hand = MOON_HANDS[moon];
      const seed = dailySeed(day, MOON_HAND_KEY);
      this.newGame(hand.variant, hand.options, seed, false, { kind: 'daily', day, moon });
      return;
    }
    this.newGame(key, undefined, dailySeed(day, key), false, { kind: 'daily', day });
  }

  /** Nombre de una mano del día: el juego, o la mano especial de la luna. */
  private dailyHandName(key: string, day: string): string {
    if (key !== MOON_HAND_KEY) return variantName(this.tr, key);
    return this.tr.t(specialMoonDay(day) === 'new' ? 'moonHandNew' : 'moonHandFull');
  }

  /** Hemisferio elegido, o deducido del huso horario del dispositivo. */
  private hemisphere(): Hemisphere {
    if (this.settings.hemisphere !== 'auto') return this.settings.hemisphere;
    return hemisphereFromTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }

  /** Luna del día en la barra y matiz de la estación en la mesa (se recalcula al volver). */
  private refreshAmbience(): void {
    const on = this.settings.ambience;
    const day = localDay(new Date());
    const hemisphere = this.hemisphere();
    const event = solarEventOn(day);
    this.root.dataset['season'] = on ? seasonOf(day, hemisphere) : '';
    this.seasonLayer.classList.toggle('is-event', on && event !== null);
    this.statusSky.hidden = !on;
    if (!on) return;
    const phase = moonPhaseForDay(day);
    const labels = [moonName(this.tr, phase.name)];
    const icons: Element[] = [moonIcon(phase.fraction, 'moon-icon status__moon')];
    if (event) {
      const kind = solarEventKind(event, hemisphere);
      labels.push(this.tr.t(`solar.${kind}`));
      icons.push(el('span', 'status__solar', kind.endsWith('solstice') ? '☉' : '◐'));
    }
    this.statusSky.replaceChildren(...icons);
    this.statusSky.setAttribute('aria-label', labels.join(' · '));
    this.statusSky.title = labels.join(' · ');
  }

  /** Comparte (o copia) el resultado de una mano del día ganada. Sin datos personales. */
  private async shareDaily(
    variantId: string,
    day: string,
  ): Promise<'shared' | 'copied' | 'failed'> {
    const result = this.dailyLog[day]?.[variantId];
    const name = this.dailyHandName(variantId, day);
    if (!result?.won) return 'failed';
    const tr = this.tr;
    const [, m = '', d = ''] = day.split('-');
    const text = tr.t('dailyShareText', {
      app: tr.t('appTitle'),
      date: `${d}/${m}`,
      variant: name,
      moves: tr.plural('moves', result.moves),
      time: formatDuration(result.timeMs),
    });
    // Los tipos del DOM dan `share` y `clipboard` por seguros; algunos navegadores no los tienen.
    const nav: Partial<Pick<Navigator, 'share' | 'clipboard'>> = navigator;
    try {
      if (nav.share) {
        await nav.share({ text });
        return 'shared';
      }
      if (!nav.clipboard) return 'failed';
      await nav.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  /**
   * Mano nueva al azar. Con "solo manos ganables" se le pide al solver (en el worker) una
   * semilla verificada; mientras busca, la mesa actual sigue visible y jugable.
   */
  private startRandomGame(
    variantId: string,
    options: unknown,
    mode: GameMode = NORMAL_MODE,
    verify = this.settings.winnableOnly,
  ): void {
    if (!verify) {
      this.newGame(variantId, options, randomSeed(), false, mode);
      return;
    }
    const token = ++this.searchToken;
    this.searching = true;
    this.updateStatus();
    void this.solver.winnable(variantId, options, WINNABLE_TIME_LIMIT_MS).then((found) => {
      if (token !== this.searchToken) return; // otra partida empezó mientras tanto
      this.searching = false;
      // Sin worker o sin resultado: mano aleatoria, marcada como no verificada.
      this.newGame(variantId, options, found?.seed ?? randomSeed(), found?.verified ?? false, mode);
    });
  }

  /**
   * Preferencias visuales del jugador que también valen en manos con opciones fijas (camino,
   * mano del día, desafíos): el palo de Spider de un palo. No cambia la dificultad de la mano.
   */
  private withPreferences(variantId: string, options: unknown): unknown {
    if (variantId !== 'spider' || !isPlainRecord(options)) return options;
    const mine = this.settings.optionsByVariant['spider'];
    if (!isPlainRecord(mine)) return options;
    const out: Record<string, unknown> = { ...options };
    for (const key of ['oneSuit', 'redSuit', 'blackSuit']) {
      if (out[key] === undefined && mine[key] !== undefined) out[key] = mine[key];
    }
    return out;
  }

  newGame(
    variantId: string,
    options: unknown,
    seed: string,
    verified = false,
    mode: GameMode = NORMAL_MODE,
  ): void {
    options = this.withPreferences(variantId, options);
    this.searchToken++;
    this.searching = false;
    this.flushPending();
    this.hideVictory();
    // Abandonar una partida empezada y sin ganar corta la racha (en la tabla de esa partida).
    this.creditPlayTime();
    let abandonedUnlocks: readonly string[] = [];
    if (this.counted && !this.recordedWin) {
      this.updateStats(recordLoss);
      abandonedUnlocks = this.finishGame(false);
    }
    // Las manos de desafíos y del camino vienen verificadas, pero cuentan como partidas normales
    // (no de práctica): tienen su propia marca en la barra.
    this.verified = verified && mode.kind === 'normal';
    this.undos = 0;
    this.hints = 0;
    this.challengeBroken = false;
    this.recentUnlocks = [];
    this.counted = false;
    this.recordedWin = false;
    this.elapsedMs = 0;
    this.creditedMs = 0;
    this.runningSince = null;
    const autoFoundation = this.session.autoFoundation;
    this.session = sessionFor(variantId, { seed, options, autoFoundation });
    this.mode = mode;
    this.board.highlight([]);
    // Las manos del día, desafíos y tramos del camino traen sus propias opciones: no cambian
    // las que eligió el jugador para sus partidas normales.
    if (mode.kind === 'normal') {
      this.saveSettings({
        variant: this.session.variantId,
        optionsByVariant: {
          ...this.settings.optionsByVariant,
          [this.session.variantId]: this.session.options,
        },
      });
    }
    this.board.render(this.session.state, this.session.layout, 'deal');
    this.updateStatus();
    this.announceUnlocks(abandonedUnlocks);
    // Primera partida de práctica de cada juego: las reglas y consejos se abren solos.
    if (verified && !this.settings.helpSeen.includes(variantId)) {
      this.saveSettings({ helpSeen: [...this.settings.helpSeen, variantId] });
      this.openHelp(variantId);
    }
  }

  /* ---------------- Cómo jugar (modo práctica) ---------------- */

  private openHelp(variantId: string): void {
    if (this.sheet.open) this.sheet.close();
    const tr = this.tr;
    const text = HELP[tr.locale];
    const content = el('div', 'sheet__content');
    const header = el('div', 'sheet__header');
    const title = el('h2', 'sheet__title', text.title);
    const close = el('button', 'icon-button');
    close.type = 'button';
    close.setAttribute('aria-label', tr.t('close'));
    close.appendChild(icon('close'));
    close.addEventListener('click', () => {
      this.help.close();
    });
    header.append(title, close);

    const body = el('div', 'help__body');
    const section = (heading: string, items: readonly string[], ordered = false): HTMLElement => {
      const wrap = el('section', 'help__section');
      const list = el(ordered ? 'ol' : 'ul', 'help__list');
      for (const item of items) list.appendChild(el('li', '', item));
      wrap.append(el('h3', 'help__heading', heading), list);
      return wrap;
    };
    const renderBody = (id: string): void => {
      const variant = helpFor(tr.locale, id);
      body.replaceChildren();
      if (!variant) return;
      const goal = el('section', 'help__section');
      goal.append(el('h3', 'help__heading', text.goalHeading), el('p', 'help__goal', variant.goal));
      body.append(
        goal,
        section(text.rulesHeading, variant.rules),
        section(text.tipsHeading, variant.tips),
        section(text.controlsHeading, text.controls),
      );
    };
    const picker = this.segmented(
      tr.t('game'),
      variantRegistry.ids.map((id) => ({ value: id, label: variantName(tr, id) })),
      variantId,
      (id) => {
        renderBody(id);
      },
    );
    const done = el('button', 'button button--primary', text.gotIt);
    done.type = 'button';
    done.addEventListener('click', () => {
      this.help.close();
    });
    renderBody(variantId);
    content.append(header, picker, body, done);
    this.help.replaceChildren(content);
    this.help.showModal();
    content.scrollTop = 0;
  }

  setLocale(locale: Locale): void {
    this.saveSettings({ locale });
    this.tr = createTranslator(locale);
    document.documentElement.lang = locale;
    this.board.setTranslator(this.tr);
    this.updateTexts();
    this.updateStatus();
    if (this.victory.classList.contains('is-open')) this.showVictory();
  }

  /* ---------------- Victoria ---------------- */

  private showVictory(): void {
    const tr = this.tr;
    const stats = this.statsFor();
    const title = el('h2', 'victory__title', tr.t('victoryTitle'));
    const body = el(
      'p',
      'victory__body',
      tr.t('victoryBody', {
        moves: tr.plural('moves', this.session.state.moveCount),
        time: formatDuration(this.currentElapsed()),
      }),
    );
    const details = el('p', 'victory__details');
    details.textContent = [
      tr.t('victoryStreak', { n: String(stats.streak) }),
      tr.t('victoryWins', { won: String(stats.won), played: String(stats.played) }),
    ].join(' · ');
    const result = this.lastResult;
    const resultLine = result
      ? el(
          'p',
          'victory__result',
          [
            tr.t('scoreLine', { n: String(result.score) }),
            result.record ? tr.t('newRecord') : '',
            result.challenge ? tr.t('challengePassed') : '',
            result.path ? tr.t('pathLevelPassed') : '',
          ]
            .filter(Boolean)
            .join(' · '),
        )
      : null;
    const unlocks =
      this.recentUnlocks.length > 0
        ? el('p', 'victory__unlocks', this.unlockMessage(this.recentUnlocks))
        : null;
    const actions = el('div', 'victory__actions');
    const again = el('button', 'button button--primary', tr.t('startNew'));
    again.type = 'button';
    again.addEventListener('click', () => {
      this.newRandomGame();
    });
    const look = el('button', 'button', tr.t('viewTable'));
    look.type = 'button';
    look.addEventListener('click', () => {
      this.hideVictory();
      this.board.render(this.session.state, this.session.layout, 'instant');
    });
    const replayButton = el('button', 'button', tr.t('replay'));
    replayButton.type = 'button';
    replayButton.addEventListener('click', () => {
      this.playReplay();
    });
    actions.append(again, look, replayButton);
    const mode = this.mode;
    if (mode.kind === 'daily') {
      const share = el('button', 'button', tr.t('dailyShare'));
      share.type = 'button';
      share.addEventListener('click', () => {
        void this.shareDaily(mode.moon ? MOON_HAND_KEY : this.session.variantId, mode.day).then(
          (how) => {
            if (how === 'copied') share.textContent = tr.t('dailyShared');
          },
        );
      });
      actions.appendChild(share);
    }
    const panel = el('div', 'victory__panel');
    panel.setAttribute('role', 'status');
    panel.append(title, body, details);
    if (resultLine) panel.appendChild(resultLine);
    if (unlocks) panel.appendChild(unlocks);
    panel.appendChild(actions);
    this.victory.replaceChildren(panel);
    this.victory.classList.add('is-open');
    again.focus();
  }

  private hideVictory(): void {
    if (!this.victory.classList.contains('is-open')) return;
    this.victory.classList.remove('is-open');
    this.victory.replaceChildren();
    this.board.clearCelebration();
  }

  /* ---------------- Hoja de opciones ---------------- */

  private segmented<T extends string | number | boolean>(
    label: string,
    choices: readonly { value: T; label: string }[],
    current: T,
    onChange: (value: T) => void,
  ): HTMLElement {
    const field = el('div', 'field');
    const legend = el('div', 'field__label', label);
    const group = el('div', 'segmented');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    const buttons: HTMLButtonElement[] = [];
    for (const choice of choices) {
      const button = el('button', 'segmented__option', choice.label);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(choice.value === current));
      button.addEventListener('click', () => {
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
        onChange(choice.value);
      });
      buttons.push(button);
      group.appendChild(button);
    }
    field.append(legend, group);
    return field;
  }

  private openSheet(): void {
    this.flushPending();
    const tr = this.tr;
    let draftVariant = this.session.variantId;
    const draftOptions: Record<string, unknown> = {
      ...(this.session.options as Record<string, unknown>), // opciones ya validadas por la variante
    };

    const content = el('div', 'sheet__content');
    const header = el('div', 'sheet__header');
    const title = el('h2', 'sheet__title', tr.t('menu'));
    const close = el('button', 'icon-button');
    close.type = 'button';
    close.setAttribute('aria-label', tr.t('close'));
    close.appendChild(icon('close'));
    close.addEventListener('click', () => {
      this.sheet.close();
    });
    header.append(title, close);
    content.appendChild(header);

    // Opciones agrupadas en secciones plegables: solo "Nueva partida" arranca abierta.
    const section = (titleKey: MessageKey, summaryKey: MessageKey, open = false): HTMLElement => {
      const details = el('details', 'sheet__section');
      details.open = open;
      const summary = el('summary', 'sheet__section-title');
      summary.append(
        el('span', 'sheet__section-name', tr.t(titleKey)),
        el('span', 'sheet__section-hint', tr.t(summaryKey)),
      );
      const body = el('div', 'sheet__section-body');
      details.append(summary, body);
      content.appendChild(details);
      return body;
    };
    let target = section('sectionNewGame', 'sectionNewGameHint', true);

    // Juego y opciones de la variante (se aplican al empezar una partida nueva).
    const fieldsHost = el('div', 'sheet__fields');
    const renderFields = (): void => {
      fieldsHost.replaceChildren();
      for (const field of optionFields(draftVariant)) {
        if (field.visible && !field.visible(draftOptions)) continue;
        const current = draftOptions[field.key];
        fieldsHost.appendChild(
          this.segmented(
            field.label(tr),
            field.choices.map((c) => ({ value: c.value, label: c.label(tr) })),
            typeof current === 'string' ||
              typeof current === 'number' ||
              typeof current === 'boolean'
              ? current
              : '',
            (value) => {
              draftOptions[field.key] = value;
              // Cambiar la cantidad de palos muestra u oculta el selector de palo.
              if (field.key === 'suits') renderFields();
            },
          ),
        );
      }
    };
    target.appendChild(
      this.segmented(
        tr.t('game'),
        variantRegistry.ids.map((id) => ({
          value: id,
          label: variantName(tr, id),
        })),
        draftVariant,
        (value) => {
          if (value === draftVariant) return;
          draftVariant = value;
          // Opciones por defecto de la variante elegida (o las de la partida actual si es la misma).
          for (const key of Object.keys(draftOptions)) Reflect.deleteProperty(draftOptions, key);
          const base =
            value === this.session.variantId
              ? this.session.options
              : sessionFor(value, { seed: this.session.seed }).options;
          Object.assign(draftOptions, base);
          renderFields();
        },
      ),
    );
    renderFields();
    target.appendChild(fieldsHost);
    const start = el('button', 'button button--primary', tr.t('startNew'));
    start.type = 'button';
    start.addEventListener('click', () => {
      this.sheet.close();
      this.startRandomGame(draftVariant, draftOptions);
    });
    target.appendChild(start);

    const winnable = this.segmented(
      tr.t('winnableOnly'),
      [
        { value: 'on', label: tr.t('on') },
        { value: 'off', label: tr.t('off') },
      ],
      this.settings.winnableOnly ? 'on' : 'off',
      (value) => {
        this.saveSettings({ winnableOnly: value === 'on' });
      },
    );
    winnable.appendChild(el('p', 'field__hint', tr.t('winnableHelp')));
    const howTo = el('button', 'link-button', HELP[tr.locale].title);
    howTo.type = 'button';
    howTo.addEventListener('click', () => {
      this.openHelp(draftVariant);
    });
    winnable.appendChild(howTo);
    target.appendChild(winnable);

    target = section('sectionPlay', 'sectionPlayHint');

    target.appendChild(
      this.segmented(
        tr.t('autoFoundation'),
        [
          { value: 'on', label: tr.t('on') },
          { value: 'off', label: tr.t('off') },
        ],
        this.session.autoFoundation ? 'on' : 'off',
        (value) => {
          this.session.setAutoFoundation(value === 'on');
          this.saveSettings({ autoFoundation: value === 'on' });
        },
      ),
    );
    const toggle = (key: MessageKey, current: boolean, apply: (on: boolean) => void): void => {
      // Se agrega a la sección vigente al momento de llamarla.
      target.appendChild(
        this.segmented(
          tr.t(key),
          [
            { value: 'on', label: tr.t('on') },
            { value: 'off', label: tr.t('off') },
          ],
          current ? 'on' : 'off',
          (value) => {
            apply(value === 'on');
          },
        ),
      );
    };
    toggle('showTimer', this.settings.showTimer, (on) => {
      this.saveSettings({ showTimer: on });
      this.updateTimer();
    });
    toggle('showScore', this.settings.showScore, (on) => {
      this.saveSettings({ showScore: on });
      this.updateStatus();
    });

    target = section('sectionView', 'sectionViewHint');
    target.appendChild(
      this.segmented(
        tr.t('animationSpeed'),
        [
          { value: 'normal', label: tr.t('speedNormal') },
          { value: 'fast', label: tr.t('speedFast') },
        ],
        this.settings.animationSpeed,
        (value) => {
          this.saveSettings({ animationSpeed: value === 'fast' ? 'fast' : 'normal' });
          this.applyCosmetics();
        },
      ),
    );
    toggle('largeIndices', this.settings.largeIndices, (on) => {
      this.saveSettings({ largeIndices: on });
      this.board.setLargeIndices(on);
      this.board.render(this.session.state, this.session.layout, 'instant');
    });
    toggle('dimBlocked', this.settings.dimBlocked, (on) => {
      this.saveSettings({ dimBlocked: on });
      this.board.setDimmer(on ? blockedLadders : null);
      this.board.render(this.session.state, this.session.layout, 'instant');
    });
    target.appendChild(
      collectionField(
        tr,
        this.progress.unlocked,
        { back: this.settings.back, table: this.settings.table, orla: this.settings.orla },
        (kind, id) => {
          this.saveSettings({ [kind]: id });
          this.applyCosmetics();
          this.board.render(this.session.state, this.session.layout, 'instant');
        },
      ),
    );
    toggle('ambience', this.settings.ambience, (on) => {
      this.saveSettings({ ambience: on });
      this.refreshAmbience();
    });
    const hemisphere = this.segmented(
      tr.t('hemisphere'),
      [
        { value: 'auto', label: tr.t('hemisphereAuto') },
        { value: 'north', label: tr.t('hemisphereNorth') },
        { value: 'south', label: tr.t('hemisphereSouth') },
      ],
      this.settings.hemisphere,
      (value) => {
        const next = value === 'north' || value === 'south' ? value : 'auto';
        this.saveSettings({ hemisphere: next });
        this.refreshAmbience();
      },
    );
    hemisphere.appendChild(el('p', 'field__hint', tr.t('hemisphereHelp')));
    target.appendChild(hemisphere);

    target = section('sectionSound', 'sectionSoundHint');
    toggle('sound', this.settings.sound, (on) => {
      this.saveSettings({ sound: on });
      this.sounds.setEnabled(on);
      if (on) this.sounds.place(); // muestra (y desbloquea el audio en iOS con este toque)
    });
    const volumeField = el('div', 'field');
    const volumeLabel = el('label', 'field__label', tr.t('volume'));
    volumeLabel.htmlFor = 'volume-range';
    const range = el('input', 'volume-range');
    range.id = 'volume-range';
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.step = '5';
    range.value = String(Math.round(this.settings.volume * 100));
    range.addEventListener('input', () => {
      this.sounds.setVolume(Number(range.value) / 100);
    });
    range.addEventListener('change', () => {
      const volume = Number(range.value) / 100;
      this.saveSettings({ volume });
      this.sounds.setVolume(volume);
      this.sounds.place(); // muestra del nivel elegido
    });
    volumeField.append(volumeLabel, range);
    target.appendChild(volumeField);
    toggle('ambientSound', this.settings.ambientSound, (on) => {
      this.saveSettings({ ambientSound: on });
      this.ambient.setEnabled(on); // este toque desbloquea el audio en iOS
    });

    target = section('sectionHand', 'sectionHandHint');

    // Semilla: visible, copiable e ingresable para rejugar una mano.
    const seedField = el('div', 'field');
    seedField.appendChild(el('div', 'field__label', tr.t('seed')));
    const seedRow = el('div', 'seed-row');
    const seedValue = el('output', 'seed-value', formatSeed(this.session.seed));
    const copy = el('button', 'button', tr.t('copy'));
    copy.type = 'button';
    const copyStatus = el('span', 'field__hint');
    copyStatus.setAttribute('aria-live', 'polite');
    copy.addEventListener('click', () => {
      navigator.clipboard.writeText(formatSeed(this.session.seed)).then(
        () => {
          copyStatus.textContent = tr.t('copied');
        },
        () => {
          copyStatus.textContent = tr.t('copyFailed');
        },
      );
    });
    seedRow.append(seedValue, copy);
    seedField.append(
      seedRow,
      el('p', 'field__hint', tr.t(this.verified ? 'dealVerified' : 'dealRandom')),
      copyStatus,
    );

    const form = el('form', 'seed-row');
    const input = el('input', 'seed-input');
    input.type = 'text';
    input.inputMode = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'characters');
    input.placeholder = tr.t('seedPlaceholder');
    input.maxLength = 16;
    input.setAttribute('aria-label', tr.t('seed'));
    const play = el('button', 'button', tr.t('playSeed'));
    play.type = 'submit';
    const seedError = el('span', 'field__hint field__hint--error');
    seedError.setAttribute('aria-live', 'polite');
    form.append(input, play);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const seed = parseSeed(input.value);
      if (!seed) {
        seedError.textContent = tr.t('seedInvalid');
        input.setAttribute('aria-invalid', 'true');
        return;
      }
      this.sheet.close();
      this.newGame(draftVariant, draftOptions, seed);
    });
    input.addEventListener('input', () => {
      seedError.textContent = '';
      input.removeAttribute('aria-invalid');
    });
    seedField.append(form, seedError, el('p', 'field__hint', tr.t('seedHelp')));
    target.appendChild(seedField);

    target = section('sectionBackup', 'sectionBackupHint');
    target.appendChild(
      backupField({
        tr,
        lastSaved: () => this.lastSavedText(),
        formatDate: (iso) => formatDay(localDay(new Date(iso)), tr.locale),
        current: () => this.currentBackup(false),
        save: () => this.saveBackupFile(),
        snapshots: () => this.snapshots.list(),
        isPersistent: requestPersistence,
        restore: (backup, fromFile) => this.restoreBackup(backup, fromFile),
      }),
    );

    target = section('sectionGeneral', 'sectionGeneralHint');

    // La ayuda del teclado solo tiene sentido con teclado y mouse (no en el iPhone).
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const keys = el('section', 'field');
      keys.append(
        el('div', 'field__label', tr.t('keyboard')),
        el('p', 'field__hint', tr.t('keyboardHelp')),
      );
      target.appendChild(keys);
    }

    target.appendChild(
      this.segmented(
        tr.t('language'),
        LOCALES.map((l) => ({ value: l, label: l === 'es' ? 'Español' : 'Русский' })),
        tr.locale,
        (value) => {
          this.setLocale(value);
          this.sheet.close();
          this.openSheet();
        },
      ),
    );

    // Las estadísticas viven en la portada: desde acá se vuelve a ella.
    const home = el('button', 'link-button', tr.t('coverHome'));
    home.type = 'button';
    home.addEventListener('click', () => {
      this.sheet.close();
      this.openCover();
    });
    target.appendChild(home);
    content.appendChild(this.versionLine());

    this.sheet.replaceChildren(content);
    if (!this.sheet.open) this.sheet.showModal();
  }

  /** Versión y commit del build: el commit enlaza al código exacto en GitHub. */
  private versionLine(): HTMLElement {
    const tr = this.tr;
    const info = buildInfo();
    const line = el('p', 'version', `${tr.t('version')} ${info.version} · `);
    if (info.commit === null) {
      line.appendChild(document.createTextNode(tr.t('versionLocal')));
      return line;
    }
    const link = el('a', 'version__commit', shortCommit(info.commit));
    link.href = commitUrl(info.commit);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', tr.t('versionCommit'));
    line.appendChild(link);
    return line;
  }
}

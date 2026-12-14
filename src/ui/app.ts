/**
 * Aplicación: une sesión de juego, renderer, interacción y controles. Todo el texto visible sale
 * del traductor (español / ruso).
 */
import {
  freeCellRules,
  formatSeed,
  klondikeRules,
  parseSeed,
  spiderRules,
  variantRegistry,
} from '../engine';
import { LOCALES } from '../design/labels';
import { Board, type RenderMode } from './board';
import { createTranslator, type Locale, type MessageKey, type Translator } from './i18n';
import { icon, type IconName } from './icons';
import { attachInput } from './input';
import { randomSeed } from './seed';
import { createSession, type Session, type SessionInit, type Step } from './session';
import { optionFields } from './variant-options';

function sessionFor(variantId: string, init: SessionInit): Session {
  switch (variantId) {
    case 'freecell':
      return createSession(freeCellRules, init);
    case 'spider':
      return createSession(spiderRules, init);
    case 'klondike':
    default:
      return createSession(klondikeRules, init);
  }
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
  private readonly statusMoves = el('span', 'status__moves');
  private readonly controls = new Map<string, ControlButton>();
  private readonly sheet = el('dialog', 'sheet');
  private readonly victory = el('div', 'victory');
  private pending: number[] = [];
  private pendingFinal: { step: Step } | null = null;
  private resizeFrame = 0;

  constructor(root: HTMLElement, locale: Locale) {
    this.root = root;
    this.tr = createTranslator(locale);
    document.documentElement.lang = locale;

    const status = el('header', 'status');
    status.append(this.statusVariant, this.statusSeed, this.statusMoves);
    const boardHost = el('main', 'board-host');
    const nav = el('nav', 'controls');
    root.append(status, boardHost, nav, this.sheet, this.victory);

    this.board = new Board(boardHost, this.tr);
    this.session = sessionFor('klondike', { seed: randomSeed() });

    this.addControl(nav, 'newGame', 'newGame', () => {
      this.newGame(this.session.variantId, this.session.options, randomSeed());
    });
    this.addControl(nav, 'undo', 'undo', () => {
      this.step(this.session.undo());
    });
    this.addControl(nav, 'redo', 'redo', () => {
      this.step(this.session.redo());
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
      },
    });

    new ResizeObserver(() => {
      cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => {
        this.board.render(this.session.state, this.session.layout, 'instant');
      });
    }).observe(this.board.element);

    document.addEventListener('keydown', (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
      event.preventDefault();
      this.step(event.shiftKey ? this.session.redo() : this.session.undo());
    });

    this.sheet.addEventListener('click', (event) => {
      // Tocar fuera del contenido (el fondo del diálogo) lo cierra.
      if (event.target === this.sheet) this.sheet.close();
    });

    this.updateTexts();
    this.board.render(this.session.state, this.session.layout, 'deal');
    this.updateStatus();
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
    document.title = this.tr.t('appTitle');
  }

  private updateStatus(): void {
    const state = this.session.state;
    this.statusVariant.textContent = this.tr.t(`variant.${this.session.variantId}` as MessageKey);
    this.statusSeed.textContent = formatSeed(this.session.seed);
    this.statusSeed.setAttribute(
      'aria-label',
      `${this.tr.t('seed')}: ${formatSeed(this.session.seed)}`,
    );
    this.statusMoves.textContent = this.tr.plural('moves', state.moveCount);
    const undo = this.controls.get('undo');
    const redo = this.controls.get('redo');
    if (undo) undo.button.disabled = !this.session.canUndo();
    if (redo) redo.button.disabled = !this.session.canRedo();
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
    this.board.render(first, this.session.layout, mode);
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
      void this.board.celebrate().then(() => {
        this.showVictory();
      });
    }
  }

  newGame(variantId: string, options: unknown, seed: string): void {
    this.flushPending();
    this.hideVictory();
    const autoFoundation = this.session.autoFoundation;
    this.session = sessionFor(variantId, { seed, options, autoFoundation });
    this.board.render(this.session.state, this.session.layout, 'deal');
    this.updateStatus();
  }

  setLocale(locale: Locale): void {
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
    const title = el('h2', 'victory__title', tr.t('victoryTitle'));
    const body = el(
      'p',
      'victory__body',
      tr.t('victoryBody', { moves: tr.plural('moves', this.session.state.moveCount) }),
    );
    const again = el('button', 'button button--primary', tr.t('startNew'));
    again.type = 'button';
    again.addEventListener('click', () => {
      this.newGame(this.session.variantId, this.session.options, randomSeed());
    });
    const panel = el('div', 'victory__panel');
    panel.setAttribute('role', 'status');
    panel.append(title, body, again);
    this.victory.replaceChildren(panel);
    this.victory.classList.add('is-open');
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

    // Juego y opciones de la variante (se aplican al empezar una partida nueva).
    const fieldsHost = el('div', 'sheet__fields');
    const renderFields = (): void => {
      fieldsHost.replaceChildren();
      for (const field of optionFields(draftVariant)) {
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
            },
          ),
        );
      }
    };
    content.appendChild(
      this.segmented(
        tr.t('game'),
        variantRegistry.ids.map((id) => ({
          value: id,
          label: tr.t(`variant.${id}` as MessageKey),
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
    content.appendChild(fieldsHost);
    const start = el('button', 'button button--primary', tr.t('startNew'));
    start.type = 'button';
    start.addEventListener('click', () => {
      this.sheet.close();
      this.newGame(draftVariant, draftOptions, randomSeed());
    });
    content.appendChild(start);

    content.appendChild(
      this.segmented(
        tr.t('autoFoundation'),
        [
          { value: 'on', label: tr.t('on') },
          { value: 'off', label: tr.t('off') },
        ],
        this.session.autoFoundation ? 'on' : 'off',
        (value) => {
          this.session.setAutoFoundation(value === 'on');
        },
      ),
    );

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
    seedField.append(seedRow, copyStatus);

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
    content.appendChild(seedField);

    content.appendChild(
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

    this.sheet.replaceChildren(content);
    if (!this.sheet.open) this.sheet.showModal();
  }
}

/**
 * Colección en Opciones: reversos (con vista previa), fondos de mesa y orlas. Lo bloqueado se ve
 * con un candado y dice qué logro o constelación lo desbloquea. DOM con `textContent`.
 */
import { createCardElement } from '../design/card';
import {
  BACKS,
  isUnlocked,
  ORLAS,
  REQUIREMENTS,
  TABLES,
  type CollectionKind,
  type Requirement,
} from '../pwa/collection';
import type { MessageKey, Translator } from './i18n';
import { ACHIEVEMENT_TEXT, achievementText } from './i18n/achievements';

export interface CollectionChoice {
  readonly back: string;
  readonly table: string;
  readonly orla: string;
}

export function collectionItemName(tr: Translator, kind: CollectionKind, id: string): string {
  // Cada coleccionable tiene su clave `collect.<tipo>.<id>` en es.ts y ru.ts (lo verifica un test).
  return tr.t(`collect.${kind}.${id}` as MessageKey);
}

export function requirementText(tr: Translator, req: Requirement): string {
  switch (req.kind) {
    case 'free':
      return '';
    case 'achievement':
      return tr.t('collectNeedsAchievement', { name: achievementText(tr.locale, req.id).name });
    case 'constellation':
      return tr.t('collectNeedsConstellation', {
        name: ACHIEVEMENT_TEXT[tr.locale].constellations[req.id],
      });
  }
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

export function collectionField(
  tr: Translator,
  unlocked: Readonly<Record<string, string>>,
  current: CollectionChoice,
  onChange: (kind: CollectionKind, id: string) => void,
): HTMLElement {
  const field = el('div', 'field collection');
  field.appendChild(el('div', 'field__label', tr.t('collection')));
  const hint = el('p', 'field__hint collection__hint');
  hint.setAttribute('aria-live', 'polite');

  const group = (kind: CollectionKind, ids: readonly string[], selected: string): HTMLElement => {
    const box = el('div', `collection__group collection__group--${kind}`);
    box.appendChild(el('div', 'collection__title', tr.t(`collection.${kind}` as MessageKey)));
    const row = el('div', 'collection__row');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', tr.t(`collection.${kind}` as MessageKey));
    const buttons: HTMLButtonElement[] = [];
    const requirements: Readonly<Record<string, Requirement>> = REQUIREMENTS[kind];
    for (const id of ids) {
      const req = requirements[id] ?? { kind: 'free' };
      const open = isUnlocked(req, unlocked);
      const name = collectionItemName(tr, kind, id);
      const button = el('button', `collection__item collection__item--${kind}`);
      button.type = 'button';
      button.dataset['id'] = id;
      if (kind === 'back') {
        button.appendChild(
          createCardElement(document, {
            suit: 'spades',
            rank: 1,
            faceUp: false,
            detail: 'full',
            locale: tr.locale,
            back: id,
          }),
        );
      } else {
        const swatch = el('span', `collection__swatch collection__swatch--${kind}-${id}`);
        swatch.setAttribute('aria-hidden', 'true');
        button.appendChild(swatch);
      }
      button.appendChild(el('span', 'collection__name', open ? name : `🔒 ${name}`));
      button.setAttribute('aria-pressed', String(open && id === selected));
      if (!open) {
        button.classList.add('is-locked');
        button.setAttribute('aria-disabled', 'true');
        button.setAttribute('aria-label', `${name}. ${requirementText(tr, req)}`);
      }
      button.addEventListener('click', () => {
        if (!open) {
          hint.textContent = `${name}: ${requirementText(tr, req)}`;
          return;
        }
        hint.textContent = '';
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
        onChange(kind, id);
      });
      buttons.push(button);
      row.appendChild(button);
    }
    box.appendChild(row);
    return box;
  };

  field.append(
    group('back', BACKS, current.back),
    group('table', TABLES, current.table),
    group('orla', ORLAS, current.orla),
    hint,
  );
  return field;
}

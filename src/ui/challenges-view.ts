/**
 * Vista "Desafíos" de la portada: cada desafío con su regla, si ya se superó y el mejor intento,
 * y los récords de puntaje por juego. DOM con `createElement` y `textContent`.
 */
import { CHALLENGES } from '../pwa/challenges';
import type { Records } from '../pwa/records';
import type { MessageKey, Translator } from './i18n';

export interface ChallengesModel {
  readonly tr: Translator;
  readonly records: Records;
  readonly variants: readonly string[];
  readonly variantName: (id: string) => string;
  readonly formatDuration: (ms: number) => string;
}

export interface ChallengesActions {
  readonly play: (id: string) => void;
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

export function challengeText(tr: Translator, id: string): { name: string; desc: string } {
  // Cada desafío tiene `challenge.<id>` y `challenge.<id>.desc` en es.ts y ru.ts (hay test).
  return {
    name: tr.t(`challenge.${id}` as MessageKey),
    desc: tr.t(`challenge.${id}.desc` as MessageKey),
  };
}

export function challengesView(model: ChallengesModel, actions: ChallengesActions): HTMLElement {
  const { tr, records } = model;
  const view = el('section', 'challenges');
  view.setAttribute('aria-labelledby', 'challenges-title');
  const heading = el('h2', 'cover__stats-title', tr.t('challengesTitle'));
  heading.id = 'challenges-title';
  const done = CHALLENGES.filter((c) => c.id in records.challenges).length;
  const summary = el(
    'p',
    'field__hint challenges__summary',
    tr.t('challengesDone', { done: String(done), total: String(CHALLENGES.length) }),
  );

  const list = el('ul', 'challenges__list');
  for (const challenge of CHALLENGES) {
    const text = challengeText(tr, challenge.id);
    const best = records.challenges[challenge.id];
    const item = el('li', best ? 'challenge is-done' : 'challenge');
    const info = el('div', 'challenge__info');
    info.append(
      el('span', 'challenge__name', `${best ? '✦ ' : ''}${text.name}`),
      el('span', 'challenge__desc', text.desc),
    );
    if (best) {
      info.appendChild(
        el(
          'span',
          'challenge__best',
          tr.t('challengeBest', {
            moves: tr.plural('moves', best.moves),
            time: model.formatDuration(best.timeMs),
          }),
        ),
      );
    }
    const play = el('button', best ? 'button' : 'button button--primary', tr.t('challengePlay'));
    play.type = 'button';
    play.setAttribute('aria-label', `${tr.t('challengePlay')}: ${text.name}`);
    play.addEventListener('click', () => {
      actions.play(challenge.id);
    });
    item.append(info, play);
    list.appendChild(item);
  }

  // Récords de puntaje.
  const recordsBox = el('div', 'challenges__records');
  recordsBox.appendChild(el('h3', 'challenges__subtitle', tr.t('recordsTitle')));
  for (const id of model.variants) {
    const best = records.best[id];
    const row = el('div', 'stats__row');
    row.append(
      el('span', 'stats__label', model.variantName(id)),
      el('span', 'stats__value', best ? tr.t('scoreLine', { n: String(best.score) }) : '—'),
    );
    recordsBox.appendChild(row);
  }
  recordsBox.appendChild(el('p', 'field__hint', tr.t('recordsHelp')));

  const back = el('button', 'button cover__back', tr.t('coverBack'));
  back.type = 'button';
  back.addEventListener('click', actions.back);
  view.append(heading, summary, list, recordsBox, back);
  return view;
}

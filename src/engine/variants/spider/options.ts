import { SUITS, type OptionsError, type OptionsResult, type Suit } from '../../core/types';

export interface SpiderOptions {
  /** Palos en juego (siempre 104 cartas). */
  readonly suits: 1 | 2 | 4;
  /** Permitir repartir del mazo aunque haya columnas vacías. */
  readonly allowDealWithEmpty: boolean;
  /** Palo de las cartas cuando se juega con uno solo (elegible por claridad visual). */
  readonly oneSuit: Suit;
  /** Con dos palos: el rojo y el negro elegidos. */
  readonly redSuit: 'hearts' | 'diamonds';
  readonly blackSuit: 'spades' | 'clubs';
}

export const SPIDER_DEFAULTS: SpiderOptions = {
  suits: 1,
  allowDealWithEmpty: false,
  oneSuit: 'spades',
  redSuit: 'hearts',
  blackSuit: 'spades',
};

export function validateSpiderOptions(input: unknown): OptionsResult<SpiderOptions> {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: [{ code: 'invalid-type', field: 'options' }] };
  }
  const raw = input as Record<string, unknown>; // objeto genérico: cada campo se verifica abajo
  const errors: OptionsError[] = [];

  let suits = SPIDER_DEFAULTS.suits;
  const s = raw['suits'];
  if (s !== undefined) {
    if (s === 1 || s === 2 || s === 4) suits = s;
    else errors.push({ code: 'invalid-value', field: 'suits' });
  }

  let allowDealWithEmpty = SPIDER_DEFAULTS.allowDealWithEmpty;
  const a = raw['allowDealWithEmpty'];
  if (a !== undefined) {
    if (typeof a === 'boolean') allowDealWithEmpty = a;
    else errors.push({ code: 'invalid-value', field: 'allowDealWithEmpty' });
  }

  let oneSuit = SPIDER_DEFAULTS.oneSuit;
  const o = raw['oneSuit'];
  if (o !== undefined) {
    const suit = SUITS.find((x) => x === o);
    if (suit) oneSuit = suit;
    else errors.push({ code: 'invalid-value', field: 'oneSuit' });
  }

  let redSuit = SPIDER_DEFAULTS.redSuit;
  const r = raw['redSuit'];
  if (r !== undefined) {
    if (r === 'hearts' || r === 'diamonds') redSuit = r;
    else errors.push({ code: 'invalid-value', field: 'redSuit' });
  }

  let blackSuit = SPIDER_DEFAULTS.blackSuit;
  const b = raw['blackSuit'];
  if (b !== undefined) {
    if (b === 'spades' || b === 'clubs') blackSuit = b;
    else errors.push({ code: 'invalid-value', field: 'blackSuit' });
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, options: { suits, allowDealWithEmpty, oneSuit, redSuit, blackSuit } };
}

/**
 * Opciones de cada variante tal como se muestran en la UI (controles segmentados). Las opciones
 * siempre se validan con `validateOptions` de la variante antes de usarse.
 */
import type { Translator } from './i18n';

export type OptionValue = string | number | boolean;

export interface OptionChoice {
  readonly value: OptionValue;
  label(tr: Translator): string;
}

export interface OptionField {
  readonly key: string;
  label(tr: Translator): string;
  readonly choices: readonly OptionChoice[];
  /** Si el campo aplica con estas opciones (p. ej. el palo, solo con 1 o 2 palos). */
  visible?(options: Readonly<Record<string, unknown>>): boolean;
}

const KLONDIKE_FIELDS: readonly OptionField[] = [
  {
    key: 'draw',
    label: (tr) => tr.t('draw'),
    choices: [
      { value: 1, label: (tr) => tr.t('draw1') },
      { value: 3, label: (tr) => tr.t('draw3') },
    ],
  },
  {
    key: 'redeals',
    label: (tr) => tr.t('redeals'),
    choices: [
      { value: 'unlimited', label: (tr) => tr.t('unlimited') },
      { value: 3, label: (tr) => tr.plural('redealsCount', 3) },
      { value: 1, label: (tr) => tr.plural('redealsCount', 1) },
      { value: 0, label: () => '0' },
    ],
  },
];

const FREECELL_FIELDS: readonly OptionField[] = [
  {
    key: 'freeCells',
    label: (tr) => tr.t('freeCells'),
    choices: [4, 3, 2, 1].map((n) => ({ value: n, label: () => String(n) })),
  },
];

const SPIDER_FIELDS: readonly OptionField[] = [
  {
    key: 'suits',
    label: (tr) => tr.t('suits'),
    choices: [1, 2, 4].map((n) => ({
      value: n,
      label: (tr: Translator) => tr.plural('suitsCount', n),
    })),
  },
  {
    key: 'oneSuit',
    label: (tr) => tr.t('oneSuit'),
    visible: (options) => options['suits'] === 1,
    choices: (['spades', 'hearts', 'diamonds', 'clubs'] as const).map((suit) => ({
      value: suit,
      label: (tr: Translator) => tr.t(`suitName.${suit}`),
    })),
  },
  {
    key: 'blackSuit',
    label: (tr) => tr.t('blackSuit'),
    visible: (options) => options['suits'] === 2,
    choices: (['spades', 'clubs'] as const).map((suit) => ({
      value: suit,
      label: (tr: Translator) => tr.t(`suitName.${suit}`),
    })),
  },
  {
    key: 'redSuit',
    label: (tr) => tr.t('redSuit'),
    visible: (options) => options['suits'] === 2,
    choices: (['hearts', 'diamonds'] as const).map((suit) => ({
      value: suit,
      label: (tr: Translator) => tr.t(`suitName.${suit}`),
    })),
  },
  {
    key: 'allowDealWithEmpty',
    label: (tr) => tr.t('allowDealWithEmpty'),
    choices: [
      { value: false, label: (tr) => tr.t('off') },
      { value: true, label: (tr) => tr.t('on') },
    ],
  },
];

const YUKON_FIELDS: readonly OptionField[] = [
  {
    key: 'building',
    label: (tr) => tr.t('building'),
    choices: [
      { value: 'alternate', label: (tr) => tr.t('buildingAlternate') },
      { value: 'suit', label: (tr) => tr.t('buildingSuit') },
    ],
  },
];

const SCORPION_FIELDS: readonly OptionField[] = [
  {
    key: 'emptyColumn',
    label: (tr) => tr.t('emptyColumn'),
    choices: [
      { value: 'king', label: (tr) => tr.t('emptyColumnKing') },
      { value: 'any', label: (tr) => tr.t('emptyColumnAny') },
    ],
  },
];

export function optionFields(variantId: string): readonly OptionField[] {
  switch (variantId) {
    case 'klondike':
      return KLONDIKE_FIELDS;
    case 'freecell':
      return FREECELL_FIELDS;
    case 'spider':
      return SPIDER_FIELDS;
    case 'yukon':
      return YUKON_FIELDS;
    case 'scorpion':
      return SCORPION_FIELDS;
    default:
      return [];
  }
}

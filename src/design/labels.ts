import type { Rank, Suit } from '../engine';

/** Idiomas de la app. */
export type Locale = 'es' | 'ru';
export const LOCALES: readonly Locale[] = ['es', 'ru'];

/** Índice de la carta. En ruso: Т (туз), В (валет), Д (дама), К (король). */
const INDEX_LETTERS: Readonly<Record<Locale, Readonly<Record<1 | 11 | 12 | 13, string>>>> = {
  es: { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' },
  ru: { 1: 'Т', 11: 'В', 12: 'Д', 13: 'К' },
};

export function rankIndex(rank: Rank, locale: Locale): string {
  switch (rank) {
    case 1:
    case 11:
    case 12:
    case 13:
      return INDEX_LETTERS[locale][rank];
    default:
      return String(rank);
  }
}

const RANK_NAMES: Readonly<Record<Locale, readonly string[]>> = {
  es: [
    'As',
    'Dos',
    'Tres',
    'Cuatro',
    'Cinco',
    'Seis',
    'Siete',
    'Ocho',
    'Nueve',
    'Diez',
    'Jota',
    'Reina',
    'Rey',
  ],
  ru: [
    'Туз',
    'Двойка',
    'Тройка',
    'Четвёрка',
    'Пятёрка',
    'Шестёрка',
    'Семёрка',
    'Восьмёрка',
    'Девятка',
    'Десятка',
    'Валет',
    'Дама',
    'Король',
  ],
};

/** "de corazones" / "червей": en ruso el palo va en genitivo plural. */
const SUIT_NAMES: Readonly<Record<Locale, Readonly<Record<Suit, string>>>> = {
  es: { hearts: 'corazones', diamonds: 'diamantes', clubs: 'tréboles', spades: 'picas' },
  ru: { hearts: 'червей', diamonds: 'бубен', clubs: 'треф', spades: 'пик' },
};

/** Nombre accesible de una carta: "Reina de corazones", "Дама червей". */
export function cardName(suit: Suit, rank: Rank, locale: Locale): string {
  const rankName = RANK_NAMES[locale][rank - 1] ?? String(rank);
  const suitName = SUIT_NAMES[locale][suit];
  return locale === 'es' ? `${rankName} de ${suitName}` : `${rankName} ${suitName}`;
}

/** Nombre accesible del reverso. */
export function cardBackName(locale: Locale): string {
  return locale === 'es' ? 'Carta boca abajo' : 'Карта рубашкой вверх';
}

import type { MessageKey, PluralKey } from './es';

/** Textos de la UI en ruso. El tipo obliga a tener exactamente las mismas claves que `es`. */
export const ru: Readonly<Record<MessageKey, string>> = {
  appTitle: 'Пасьянс',
  'variant.klondike': 'Косынка',
  'variant.spider': 'Паук',
  'variant.freecell': 'Свободная ячейка',
  newGame: 'Новая',
  undo: 'Отменить',
  redo: 'Повторить',
  menu: 'Настройки',
  close: 'Закрыть',
  game: 'Игра',
  startNew: 'Новая игра',
  draw: 'Брать из колоды',
  draw1: 'По одной',
  draw3: 'По три',
  redeals: 'Проходы по колоде',
  unlimited: 'Без ограничений',
  suits: 'Масти',
  allowDealWithEmpty: 'Сдавать при пустых столбцах',
  freeCells: 'Свободные ячейки',
  autoFoundation: 'Автоматически убирать безопасные карты в дом',
  on: 'Да',
  off: 'Нет',
  seed: 'Код расклада',
  seedHelp: 'Один и тот же код и те же настройки всегда дают ту же раздачу.',
  copy: 'Копировать',
  copied: 'Скопировано',
  copyFailed: 'Не удалось скопировать',
  seedPlaceholder: 'ABCDE-FGHJK',
  playSeed: 'Сыграть этот расклад',
  seedInvalid: 'Код — это 10 латинских букв или цифр (без I, L, O и U).',
  language: 'Язык',
  victoryTitle: 'Победа!',
  victoryBody: 'Решено за {moves}.',
  'pile.stock': 'Колода',
  'pile.waste': 'Сброс',
  'pile.foundation': 'Дом',
  'pile.tableau': 'Столбец',
  'pile.freecell': 'Свободная ячейка',
  empty: 'пусто',
  board: 'Игровой стол',
};

/** Ruso: one (1, 21…), few (2–4, 22–24…), many (5–20, 25…), other (fracciones). */
export const ruPlurals: Readonly<
  Record<PluralKey, Readonly<{ one: string; few: string; many: string; other: string }>>
> = {
  moves: { one: '{n} ход', few: '{n} хода', many: '{n} ходов', other: '{n} хода' },
  redealsCount: { one: '{n} раз', few: '{n} раза', many: '{n} раз', other: '{n} раза' },
  suitsCount: { one: '{n} масть', few: '{n} масти', many: '{n} мастей', other: '{n} масти' },
};

/** Textos de la UI en español. Es la referencia: `ru.ts` tiene que tener las mismas claves. */
export const es = {
  appTitle: 'Solitario',
  'variant.klondike': 'Klondike',
  'variant.spider': 'Spider',
  'variant.freecell': 'FreeCell',
  newGame: 'Nueva',
  undo: 'Deshacer',
  redo: 'Rehacer',
  menu: 'Opciones',
  close: 'Cerrar',
  game: 'Juego',
  startNew: 'Nueva partida',
  draw: 'Robar del mazo',
  draw1: 'De a 1',
  draw3: 'De a 3',
  redeals: 'Vueltas al mazo',
  unlimited: 'Sin límite',
  suits: 'Palos',
  allowDealWithEmpty: 'Repartir con columnas vacías',
  freeCells: 'Celdas libres',
  autoFoundation: 'Subir solas las cartas seguras',
  on: 'Sí',
  off: 'No',
  seed: 'Semilla',
  seedHelp: 'Misma semilla y mismas opciones dan siempre el mismo reparto.',
  copy: 'Copiar',
  copied: 'Copiada',
  copyFailed: 'No se pudo copiar',
  seedPlaceholder: 'ABCDE-FGHJK',
  playSeed: 'Jugar esta mano',
  seedInvalid: 'La semilla tiene 10 letras o números (sin I, L, O ni U).',
  language: 'Idioma',
  victoryTitle: '¡Victoria!',
  victoryBody: 'Resuelta en {moves}.',
  'pile.stock': 'Mazo',
  'pile.waste': 'Descarte',
  'pile.foundation': 'Fundación',
  'pile.tableau': 'Columna',
  'pile.freecell': 'Celda libre',
  empty: 'vacía',
  board: 'Mesa de juego',
} as const;

export type MessageKey = keyof typeof es;

/** Textos con plural: formas según `Intl.PluralRules` de cada idioma. */
export const esPlurals = {
  moves: { one: '{n} movimiento', other: '{n} movimientos' },
  redealsCount: { one: '{n} vez', other: '{n} veces' },
  suitsCount: { one: '{n} palo', other: '{n} palos' },
} as const;

export type PluralKey = keyof typeof esPlurals;

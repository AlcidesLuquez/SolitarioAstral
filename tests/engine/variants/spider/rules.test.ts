import { describe, expect, it } from 'vitest';
import {
  blockedLadders,
  createRng,
  isSameSuitRun,
  parseCards,
  seedFromBytes,
  SP_FOUNDATIONS,
  SP_STOCK,
  SP_TABLEAUS,
  spiderRules as rules,
  spiderRules,
  SPIDER_DEFAULTS,
  validateSpiderOptions,
  type SpiderMove,
  type SpiderState,
} from '../../../../src/engine';
import { fullRun, SP_FILLER, spCards, spider } from '../../../helpers/spider';

const T = (i: number): string => SP_TABLEAUS[i] ?? '';
const move = (from: string, to: string, count = 1): SpiderMove => ({
  type: 'move',
  from,
  to,
  count,
});

function applyLegal(state: SpiderState, m: SpiderMove): SpiderState {
  expect(rules.isLegal(state, m)).toBe(true);
  return rules.apply(state, m);
}

describe('reparto de Spider', () => {
  it.each([1, 2, 4] as const)(
    '%i palo(s): 104 cartas, 4 columnas de 6, 6 de 5, 50 en el mazo',
    (suits) => {
      const s = rules.deal('SP1DER0000', { ...SPIDER_DEFAULTS, suits });
      SP_TABLEAUS.forEach((id, i) => {
        const cards = s.piles.find((p) => p.id === id)?.cards ?? [];
        expect(cards).toHaveLength(i < 4 ? 6 : 5);
        expect(cards.map((c) => c.faceUp)).toEqual(cards.map((_, j) => j === cards.length - 1));
      });
      expect(s.piles.find((p) => p.id === SP_STOCK)?.cards).toHaveLength(50);
      const all = s.piles.flatMap((p) => p.cards);
      expect(all).toHaveLength(104);
      expect(new Set(all.map((c) => c.id)).size).toBe(104);
      expect(new Set(all.map((c) => c.suit)).size).toBe(suits);
    },
  );

  it('misma semilla y opciones, mismo reparto', () => {
    const o = { ...SPIDER_DEFAULTS, suits: 2 } as const;
    expect(rules.deal('SP1DER0000', o)).toEqual(rules.deal('SP1DER0000', o));
  });
});

describe('mover bloques', () => {
  it('se construye sin importar el palo', () => {
    const s = spider({ tableau: ['7S', '8H'] });
    expect(rules.isLegal(s, move(T(0), T(1)))).toBe(true);
  });

  it('solo se mueve en bloque una escalera del mismo palo', () => {
    const s = spider({ tableau: ['9H 8S 7S', '9S 8H 7S', '10D', '9D'] });
    expect(rules.isLegal(s, move(T(0), T(3), 2))).toBe(true); // 8♠ 7♠ sobre 9
    expect(rules.isLegal(s, move(T(0), T(2), 3))).toBe(false); // 9♥ 8♠ 7♠: palos mezclados
    expect(rules.isLegal(s, move(T(1), T(3), 2))).toBe(false); // 8♥ 7♠
    expect(rules.isLegal(s, move(T(1), T(3), 1))).toBe(false); // 7♠ sobre 9♦: rango equivocado
  });

  it('cualquier carta o bloque va a una columna vacía', () => {
    const s = spider({ tableau: ['#KD 6C 5C 4C', ''] });
    const after = applyLegal(s, move(T(0), T(1), 3));
    expect(spCards(after, T(1))).toBe('6C 5C 4C');
    expect(spCards(after, T(0))).toBe('KD'); // se da vuelta la destapada
  });

  it('no se mueven cartas boca abajo ni hacia el mazo o la fundación', () => {
    const s = spider({ tableau: ['#9S 8S', '10S'] });
    expect(rules.isLegal(s, move(T(0), T(1), 2))).toBe(false);
    expect(rules.isLegal(s, move(T(0), SP_STOCK))).toBe(false);
    expect(rules.isLegal(s, move(T(0), SP_FOUNDATIONS[0] ?? ''))).toBe(false);
  });

  it('isSameSuitRun', () => {
    expect(isSameSuitRun(parseCards('9H 8H 7H'))).toBe(true);
    expect(isSameSuitRun(parseCards('9H 8H 6H'))).toBe(false);
    expect(isSameSuitRun(parseCards('9H 8S'))).toBe(false);
    expect(isSameSuitRun(parseCards('#9H'))).toBe(false);
  });
});

describe('retiro de K→A', () => {
  it('al completar una escalera del mismo palo se retira sola a la fundación', () => {
    const run = fullRun('S').split(' ');
    const s = spider({ tableau: [`#3D ${run.slice(0, 12).join(' ')}`, 'AS'] });
    const after = applyLegal(s, move(T(1), T(0)));
    expect(spCards(after, SP_FOUNDATIONS[0] ?? '')).toBe('AS 2S 3S 4S 5S 6S 7S 8S 9S 10S JS QS KS');
    expect(spCards(after, T(0))).toBe('3D'); // y se da vuelta la que queda
    expect(spCards(after, T(1))).toBe('');
  });

  it('una escalera completa de palos mezclados no se retira', () => {
    const mixed = 'KS QS JS 10S 9S 8S 7S 6S 5S 4S 3S 2S';
    const s = spider({ tableau: [mixed, 'AH'] });
    const after = applyLegal(s, move(T(1), T(0)));
    expect(spCards(after, T(0))).toBe(`${mixed} AH`);
    expect(spCards(after, SP_FOUNDATIONS[0] ?? '')).toBe('');
  });

  it('repartir también puede completar escaleras', () => {
    const partial = fullRun('H').split(' ').slice(0, 12).join(' ');
    const tableau = [...SP_FILLER];
    tableau[3] = partial;
    // El mazo reparte de arriba (último) a la columna 0: la 4.ª carta desde arriba va a la 3.
    const s = spider({ tableau, stock: '2C 2C.1 2C.2 2C.3 2C.4 2C.5 AH 2C.6 2C.7 2C.8' });
    const after = applyLegal(s, { type: 'deal' });
    expect(spCards(after, T(3))).toBe('');
    expect(spCards(after, SP_FOUNDATIONS[0] ?? '').split(' ')).toHaveLength(13);
  });

  it('con 8 escaleras retiradas se gana', () => {
    const suits = ['S', 'S', 'H', 'H', 'D', 'D', 'C'] as const;
    const s = spider({
      foundations: suits.map((suit, i) =>
        fullRun(suit, i % 2 === 0 ? '' : '.1')
          .split(' ')
          .reverse()
          .join(' '),
      ),
      tableau: [fullRun('C', '.1').split(' ').slice(0, 12).join(' '), 'AC.1'],
    });
    const won = applyLegal(s, move(T(1), T(0)));
    expect(won.status).toBe('won');
    expect(rules.legalMoves(won)).toEqual([]);
  });
});

describe('repartir del mazo', () => {
  it('pone una carta boca arriba en cada columna', () => {
    const stock = '2C 3C 4C 5C 6C 7C 8C 9C 10C JC QC';
    const s = applyLegal(spider({ tableau: SP_FILLER, stock }), { type: 'deal' });
    expect(spCards(s, SP_STOCK)).toBe('#2C');
    expect(spCards(s, T(0))).toBe('5H QC');
    expect(spCards(s, T(9))).toBe('5D.1 3C');
  });

  it('no se puede repartir con columnas vacías (por defecto)', () => {
    const tableau = SP_FILLER.map((c, i) => (i === 4 ? '' : c));
    const s = spider({ tableau, stock: '2C 3C 4C 5C 6C 7C 8C 9C 10C JC' });
    expect(rules.isLegal(s, { type: 'deal' })).toBe(false);
    expect(rules.legalMoves(s)).not.toContainEqual({ type: 'deal' });
  });

  it('con allowDealWithEmpty sí se puede, y la columna vacía recibe su carta', () => {
    const tableau = SP_FILLER.map((c, i) => (i === 4 ? '' : c));
    const s = spider({
      tableau,
      stock: '2C 3C 4C 5C 6C 7C 8C 9C 10C JC',
      options: { allowDealWithEmpty: true },
    });
    const after = applyLegal(s, { type: 'deal' });
    expect(spCards(after, T(4))).toBe('7C');
  });

  it('con el mazo vacío no se reparte', () => {
    expect(rules.isLegal(spider({ tableau: SP_FILLER }), { type: 'deal' })).toBe(false);
  });

  it('describeMove: repartir se dispara tocando el mazo', () => {
    const s = spider({ tableau: SP_FILLER, stock: '2C 3C 4C 5C 6C 7C 8C 9C 10C JC' });
    expect(rules.describeMove(s, { type: 'deal' })).toEqual({
      from: SP_STOCK,
      to: null,
      count: 10,
      tapPile: SP_STOCK,
    });
  });
});

describe('opciones y layout', () => {
  it('valida opciones', () => {
    expect(rules.validateOptions({})).toEqual({
      ok: true,
      options: { ...SPIDER_DEFAULTS, suits: 1 },
    });
    expect(rules.validateOptions({ suits: 3 })).toMatchObject({ ok: false });
    expect(rules.validateOptions({ allowDealWithEmpty: 'si' })).toMatchObject({ ok: false });
  });

  it('10 columnas, mazo y 8 fundaciones arriba', () => {
    const l = rules.layout({ ...SPIDER_DEFAULTS, suits: 1 });
    expect(l.columns).toBe(10);
    expect(l.slots.filter((s) => s.kind === 'foundation')).toHaveLength(8);
    expect(l.slots.filter((s) => s.kind === 'tableau')).toHaveLength(10);
  });
});

describe('propiedades con muchas semillas', () => {
  it('jugando al azar se conservan las 104 cartas y legalMoves ⊆ isLegal', () => {
    const violations: string[] = [];
    for (let i = 0; i < 30; i++) {
      const seed = seedFromBytes(new Uint8Array([i, 4, 4, 4, 4, 4, 4]));
      const suits = ([1, 2, 4] as const)[i % 3] ?? 1;
      let s = rules.deal(seed, { ...SPIDER_DEFAULTS, suits, allowDealWithEmpty: i % 2 === 0 });
      const rng = createRng(seed, 'test');
      for (let step = 0; step < 200 && s.status === 'playing'; step++) {
        const moves = rules.legalMoves(s);
        if (moves.some((m) => !rules.isLegal(s, m))) violations.push(`${seed}/${String(step)}`);
        const m = moves[rng.intBelow(Math.max(1, moves.length))];
        if (!m) break;
        s = rules.apply(s, m);
        const ids = s.piles.flatMap((p) => p.cards.map((c) => c.id));
        if (ids.length !== 104 || new Set(ids).size !== 104) violations.push(`${seed} cartas`);
        for (const p of s.piles) {
          if (p.kind === 'tableau' && p.cards.length > 0 && !p.cards.at(-1)?.faceUp) {
            violations.push(`${seed} ${p.id} tapada`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

describe('Spider de un palo: palo elegible', () => {
  it('reparte el mismo juego con el palo elegido', () => {
    const spades = spiderRules.deal('Y010801WB8', { ...SPIDER_DEFAULTS, suits: 1 });
    const hearts = spiderRules.deal('Y010801WB8', {
      ...SPIDER_DEFAULTS,
      suits: 1,
      oneSuit: 'hearts',
    });
    const cards = (s: typeof spades) => s.piles.flatMap((p) => p.cards);
    expect(cards(hearts).every((c) => c.suit === 'hearts')).toBe(true);
    expect(cards(hearts).map((c) => c.rank)).toEqual(cards(spades).map((c) => c.rank));
  });

  it('dos palos: el rojo y el negro elegidos', () => {
    const s = spiderRules.deal('BR10401A24', {
      ...SPIDER_DEFAULTS,
      suits: 2,
      redSuit: 'diamonds',
      blackSuit: 'clubs',
    });
    const suits = new Set(s.piles.flatMap((p) => p.cards.map((c) => c.suit)));
    expect([...suits].sort()).toEqual(['clubs', 'diamonds']);
    expect(validateSpiderOptions({ suits: 2, redSuit: 'spades' }).ok).toBe(false);
  });

  it('rechaza un palo inválido', () => {
    expect(validateSpiderOptions({ suits: 1, oneSuit: 'stars' }).ok).toBe(false);
  });
});

describe('escaleras tapadas al repartir', () => {
  const ids = (s: SpiderState, i: number): string[] => {
    const blocked = blockedLadders(s);
    const cards = s.piles.find((p) => p.id === T(i))?.cards ?? [];
    return cards.filter((c) => blocked.has(c.id)).map((c) => `${String(c.rank)}${c.suit}`);
  };

  it('repartir tapa la escalera armada; antes no había ninguna', () => {
    const before = spider({
      stock: Array.from({ length: 10 }, (_, i) => `KS${i ? `.${String(i)}` : ''}`).join(' '),
      tableau: ['9S 8S 7H', ...SP_FILLER.slice(1)],
    });
    expect(blockedLadders(before).size).toBe(0);
    const after = applyLegal(before, { type: 'deal' });
    expect(ids(after, 0)).toEqual(['9spades', '8spades']); // el 7 es de otro palo
    expect(blockedLadders(after).size).toBe(2); // las cartas sueltas no cuentan
  });

  it('si la carta repartida continúa la escalera, no está tapada', () => {
    expect(blockedLadders(spider({ tableau: ['9S 8S 7H'] })).size).toBe(0);
  });

  it('sigue tapada al construir encima y se libera al sacar lo que la tapa', () => {
    const s = spider({ tableau: ['9S 8S 4H', '3H', '5D'] });
    const built = applyLegal(s, move(T(1), T(0)));
    expect(ids(built, 0)).toEqual(['9spades', '8spades']);
    const freed = applyLegal(s, move(T(0), T(2)));
    expect(blockedLadders(freed).size).toBe(0);
  });

  it('una escalera que mezcla palos marca solo sus tramos del mismo palo', () => {
    expect(ids(spider({ tableau: ['10S 9H 8S 2D'] }), 0)).toEqual([]);
    expect(ids(spider({ tableau: ['10S 9S 8H 7H 6S 2D'] }), 0)).toEqual([
      '10spades',
      '9spades',
      '8hearts',
      '7hearts',
    ]);
  });

  it('varias escaleras tapadas en una columna; las de otros juegos no se marcan', () => {
    const s = spider({ tableau: ['9S 8S KH QH 2D'] });
    expect(blockedLadders(s).size).toBe(4);
    expect(blockedLadders({ ...s, variant: 'scorpion' }).size).toBe(0);
  });
});

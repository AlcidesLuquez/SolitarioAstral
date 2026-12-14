import { describe, expect, it } from 'vitest';
import { explainIllegal, FC_TABLEAUS, TABLEAUS, FOUNDATIONS } from '../../../../src/engine';
import { klondike } from '../../../helpers/klondike';
import { freecell } from '../../../helpers/freecell';
import { scorpion, yukon } from '../../../helpers/tableau-games';

const T = (i: number): string => TABLEAUS[i] ?? '';
const F = (i: number): string => FOUNDATIONS[i] ?? '';

describe('explicar jugadas inválidas', () => {
  it('Klondike: color, rango, Rey en vacía y fundación', () => {
    const state = klondike({ tableau: ['8H', '7D', '6S', '9C', '', '5H 4S', 'QH'] });
    expect(explainIllegal(state, T(1), T(0), 1)).toBe('tableau-alternate');
    expect(explainIllegal(state, T(2), T(0), 1)).toBe('tableau-alternate');
    expect(explainIllegal(state, T(2), T(3), 1)).toBe('tableau-alternate');
    expect(explainIllegal(state, T(6), T(4), 1)).toBe('empty-king');
    expect(explainIllegal(state, T(1), F(0), 1)).toBe('foundation-ace');
    expect(explainIllegal(state, T(5), F(0), 2)).toBe('foundation-one');
    // Jugada legal: no hay motivo.
    expect(explainIllegal(state, T(2), T(1), 1)).toBeNull();
  });

  it('FreeCell: grupos demasiado largos', () => {
    const tableau = ['10S 9H 8C 7D 6S', 'JD', 'AC', 'AD', 'AH', 'AS', '2C', '2D'];
    const state = freecell({ tableau, cells: ['3C', '3D', '3H', '3S'] });
    expect(explainIllegal(state, FC_TABLEAUS[0] ?? '', FC_TABLEAUS[1] ?? '', 5)).toBe('too-many');
  });

  it('Yukon por palo y Scorpion: mismo palo', () => {
    const yk = yukon({ tableau: ['10S', '9H', '', '', '', '', ''], options: { building: 'suit' } });
    expect(explainIllegal(yk, 'tableau-1', 'tableau-0', 1)).toBe('tableau-suit');
    const sc = scorpion({ tableau: ['10S', '9H', 'QD', '', '', '', ''] });
    expect(explainIllegal(sc, 'tableau-1', 'tableau-0', 1)).toBe('tableau-suit');
    expect(explainIllegal(sc, 'tableau-2', 'tableau-3', 1)).toBe('empty-king');
  });
});

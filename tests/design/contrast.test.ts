import { describe, expect, it } from 'vitest';
import tokensCss from '../../src/design/tokens.css?raw';

/** Lee los tokens de color hexadecimales de tokens.css. */
function colorTokens(css: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const match of css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, value] = match;
    if (name && value) map.set(name, value);
  }
  return map;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const tokens = colorTokens(tokensCss);
function token(name: string): string {
  const value = tokens.get(name);
  if (!value) throw new Error(`Falta el token --${name}`);
  return value;
}

describe('contraste de los design tokens (WCAG)', () => {
  it('índices rojos y negros contra el anverso: AA o más (4.5:1)', () => {
    expect(contrast(token('suit-red'), token('card-face-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('suit-black'), token('card-face-bg'))).toBeGreaterThanOrEqual(7);
  });

  it('también contra el tono sombreado del pergamino', () => {
    expect(contrast(token('suit-red'), token('card-face-bg-shade'))).toBeGreaterThanOrEqual(4.5);
  });

  it('rojas y negras se distinguen también por luminosidad, no solo por tono', () => {
    expect(contrast(token('suit-red'), token('suit-black'))).toBeGreaterThanOrEqual(2);
  });

  it('escalera tapada: sigue legible y se distingue de una carta normal', () => {
    const bg = token('card-face-bg-blocked');
    expect(contrast(token('suit-red-blocked'), bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('suit-black-blocked'), bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(token('suit-red-blocked'), token('suit-black-blocked'))).toBeGreaterThanOrEqual(
      2,
    );
    expect(contrast(token('card-face-bg'), bg)).toBeGreaterThanOrEqual(1.4);
  });

  it('texto sobre la mesa: AAA en todo el degradé', () => {
    for (const bg of ['table-bg-top', 'table-bg-mid', 'table-bg-bottom']) {
      expect(contrast(token('text-on-table'), token(bg))).toBeGreaterThanOrEqual(7);
      expect(contrast(token('text-on-table-muted'), token(bg))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('accent-gold-bright'), token(bg))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('estrellas de constelación sobre el azul noche del medallón', () => {
    expect(contrast(token('night-star'), token('night'))).toBeGreaterThanOrEqual(4.5);
  });
});

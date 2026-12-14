import { describe, expect, it } from 'vitest';
import { litPath } from '../../src/ui/moon-icon';

describe('ícono de la luna', () => {
  it('creciente con la luz a la derecha y menguante a la izquierda', () => {
    expect(litPath(0.1)).toContain('A10.00 10.00 0 0 1 0 10.00'); // borde derecho
    expect(litPath(0.9)).toContain('A10.00 10.00 0 0 0 0 10.00'); // borde izquierdo
  });

  it('llena: dos medias vueltas en sentidos opuestos cubren el disco entero', () => {
    // Borde izquierdo hacia abajo (sweep 0) y vuelta por el derecho (radio completo, sweep 0).
    expect(litPath(0.5)).toBe('M0 -10.00 A10.00 10.00 0 0 0 0 10.00 A10.00 10.00 0 0 0 0 -10.00 Z');
  });

  it('cuarto: el terminador es una recta (radio horizontal 0)', () => {
    expect(litPath(0.25)).toContain('A0.00 10.00');
  });
});

import { describe, expect, it } from 'vitest';
import {
  moonPhase,
  moonPhaseForDay,
  specialMoonDay,
  SYNODIC_DAYS,
  trueMoonEvent,
} from '../../src/pwa/moon';

describe('fase de la luna', () => {
  it('luna nueva y llena conocidas (con tolerancia de horas)', () => {
    // Luna nueva: 11 de enero de 2024, 11:57 UTC. Llena: 25 de enero de 2024, 17:54 UTC.
    const fresh = moonPhase(Date.UTC(2024, 0, 11, 11, 57));
    expect(Math.min(fresh.age, SYNODIC_DAYS - fresh.age)).toBeLessThan(0.6);
    expect(fresh.illumination).toBeLessThan(0.01);
    const full = moonPhase(Date.UTC(2024, 0, 25, 17, 54));
    expect(Math.abs(full.age - SYNODIC_DAYS / 2)).toBeLessThan(0.6);
    expect(full.illumination).toBeGreaterThan(0.99);
    expect(full.name).toBe('full');
  });

  it('cuarto creciente a mitad de camino', () => {
    // Cuarto creciente: 18 de enero de 2024, 03:53 UTC.
    expect(moonPhase(Date.UTC(2024, 0, 18, 3, 53)).name).toBe('first-quarter');
  });

  it('cada luna llena o nueva marca un solo día', () => {
    const days: string[] = [];
    for (let d = 1; d <= 31; d++) days.push(`2024-01-${String(d).padStart(2, '0')}`);
    const full = days.filter((d) => specialMoonDay(d) === 'full');
    const fresh = days.filter((d) => specialMoonDay(d) === 'new');
    expect(full.length).toBeLessThanOrEqual(1);
    expect(fresh.length).toBeLessThanOrEqual(1);
    expect(full[0] ?? '2024-01-25').toMatch(/2024-01-2[456]/);
    expect(moonPhaseForDay('2024-01-25').illumination).toBeGreaterThan(0.95);
  });

  it('Meeus: lunas llenas y nuevas con error de minutos', () => {
    // Ejemplo de Meeus 49.a: luna nueva del 18/2/1977 a las 3:37 TD (k = -283).
    const ex = trueMoonEvent(-283);
    expect(Math.abs(ex - Date.UTC(1977, 1, 18, 3, 37))).toBeLessThan(5 * 60_000);
    // Efemérides de 2024 (UTC).
    const near = (ms: number, target: number): boolean => Math.abs(ms - target) < 10 * 60_000;
    expect(near(trueMoonEvent(297), Date.UTC(2024, 0, 11, 11, 57))).toBe(true);
    expect(near(trueMoonEvent(297.5), Date.UTC(2024, 0, 25, 17, 54))).toBe(true);
  });

  it('días especiales de enero de 2024 y nombres coherentes', () => {
    expect(specialMoonDay('2024-01-11')).toBe('new');
    expect(specialMoonDay('2024-01-25')).toBe('full');
    expect(specialMoonDay('2024-01-26')).toBeNull();
    expect(moonPhaseForDay('2024-01-25').name).toBe('full');
    expect(moonPhaseForDay('2024-01-26').name).toBe('waning-gibbous');
    expect(moonPhaseForDay('2024-01-24').name).toBe('waxing-gibbous');
  });
});

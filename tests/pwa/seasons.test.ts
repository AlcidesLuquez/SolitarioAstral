import { describe, expect, it } from 'vitest';
import {
  hemisphereFromTimeZone,
  seasonOf,
  solarEventKind,
  solarEventOn,
  solarEventTime,
} from '../../src/pwa/seasons';

const near = (ms: number, target: number): boolean => Math.abs(ms - target) < 10 * 60_000;

describe('estaciones', () => {
  it('equinoccios y solsticios de 2024 (efemérides UTC, ±10 min)', () => {
    expect(near(solarEventTime(2024, 'march-equinox'), Date.UTC(2024, 2, 20, 3, 6))).toBe(true);
    expect(near(solarEventTime(2024, 'june-solstice'), Date.UTC(2024, 5, 20, 20, 51))).toBe(true);
    expect(near(solarEventTime(2024, 'september-equinox'), Date.UTC(2024, 8, 22, 12, 44))).toBe(
      true,
    );
    expect(near(solarEventTime(2024, 'december-solstice'), Date.UTC(2024, 11, 21, 9, 20))).toBe(
      true,
    );
  });

  it('días de los eventos', () => {
    expect(solarEventOn('2026-12-21')).toBe('december-solstice');
    expect(solarEventOn('2026-12-20')).toBeNull();
    expect(solarEventOn('2024-03-20')).toBe('march-equinox');
  });

  it('estación según el hemisferio', () => {
    expect(seasonOf('2026-01-15', 'north')).toBe('winter');
    expect(seasonOf('2026-01-15', 'south')).toBe('summer');
    expect(seasonOf('2026-04-15', 'north')).toBe('spring');
    expect(seasonOf('2026-07-15', 'north')).toBe('summer');
    expect(seasonOf('2026-10-15', 'south')).toBe('spring');
    expect(seasonOf('2026-12-14', 'north')).toBe('autumn');
    expect(seasonOf('2026-12-25', 'north')).toBe('winter');
    expect(solarEventKind('december-solstice', 'south')).toBe('summer-solstice');
  });

  it('hemisferio por huso horario', () => {
    expect(hemisphereFromTimeZone('America/Argentina/Buenos_Aires')).toBe('south');
    expect(hemisphereFromTimeZone('Australia/Sydney')).toBe('south');
    expect(hemisphereFromTimeZone('Europe/Moscow')).toBe('north');
    expect(hemisphereFromTimeZone('America/New_York')).toBe('north');
    expect(hemisphereFromTimeZone('America/Santiago')).toBe('south');
    expect(hemisphereFromTimeZone('America/Santo_Domingo')).toBe('north');
  });
});

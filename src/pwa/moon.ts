/**
 * Fase de la luna. Para el dibujo alcanza el mes sinódico medio (error de algunas horas); los
 * días de luna llena y nueva se calculan con el algoritmo de Meeus ("Astronomical Algorithms",
 * cap. 49, términos principales), que acierta con minutos de diferencia.
 * Funciones puras: el instante entra como milisegundos UTC.
 */

/** Duración media del mes sinódico, en días. */
export const SYNODIC_DAYS = 29.530588853;
/** Luna nueva de referencia: 6 de enero de 2000, 18:14 UTC. */
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86_400_000;

export const MOON_PHASES = [
  'new',
  'waxing-crescent',
  'first-quarter',
  'waxing-gibbous',
  'full',
  'waning-gibbous',
  'last-quarter',
  'waning-crescent',
] as const;
export type MoonPhaseName = (typeof MOON_PHASES)[number];

export interface MoonPhase {
  /** Días desde la última luna nueva, en [0, SYNODIC_DAYS). */
  readonly age: number;
  /** Fracción del ciclo en [0, 1): 0 nueva, 0,5 llena. */
  readonly fraction: number;
  /** Parte iluminada del disco, en [0, 1]. */
  readonly illumination: number;
  readonly name: MoonPhaseName;
}

export function moonPhase(ms: number): MoonPhase {
  const days = (ms - KNOWN_NEW_MOON_MS) / DAY_MS;
  const age = ((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS;
  const fraction = age / SYNODIC_DAYS;
  const illumination = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
  const name = MOON_PHASES[Math.floor(fraction * 8 + 0.5) % 8] ?? 'new';
  return { age, fraction, illumination, name };
}

/** Mediodía UTC de un día `AAAA-MM-DD`: el mismo instante para todos los husos horarios. */
export function dayNoonUtc(day: string): number {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 12);
}

const RAD = Math.PI / 180;
const JD_UNIX_EPOCH = 2440587.5;

/**
 * Instante (ms UTC) de la luna nueva (`k` entero) o llena (`k` + 0,5) número `k` contado desde
 * enero de 2000. Meeus, cap. 49; se ignora ΔT (un minuto).
 */
export function trueMoonEvent(k: number): number {
  const full = Math.abs(k % 1) > 0.25;
  const t = k / 1236.85;
  const t2 = t * t;
  const jde =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * t2 -
    0.00000015 * t2 * t +
    0.00000000073 * t2 * t2;
  const e = 1 - 0.002516 * t - 0.0000074 * t2;
  const m = (2.5534 + 29.1053567 * k - 0.0000014 * t2) * RAD;
  const mp = (201.5643 + 385.81693528 * k + 0.0107582 * t2 + 0.00001238 * t2 * t) * RAD;
  const f = (160.7108 + 390.67050284 * k - 0.0016118 * t2 - 0.00000227 * t2 * t) * RAD;
  const om = (124.7746 - 1.56375588 * k + 0.0020672 * t2) * RAD;
  const c = full
    ? -0.40614 * Math.sin(mp) + 0.17302 * e * Math.sin(m) + 0.01614 * Math.sin(2 * mp)
    : -0.4072 * Math.sin(mp) + 0.17241 * e * Math.sin(m) + 0.01608 * Math.sin(2 * mp);
  const rest =
    (full ? 0.01043 : 0.01039) * Math.sin(2 * f) +
    (full ? 0.00734 : 0.00739) * e * Math.sin(mp - m) -
    0.00515 * e * Math.sin(mp + m) +
    0.00209 * e * e * Math.sin(2 * m) -
    0.00111 * Math.sin(mp - 2 * f) -
    0.00057 * Math.sin(mp + 2 * f) +
    0.00056 * e * Math.sin(2 * mp + m) -
    0.00042 * Math.sin(3 * mp) +
    0.00042 * e * Math.sin(m + 2 * f) +
    0.00038 * e * Math.sin(m - 2 * f) -
    0.00024 * e * Math.sin(2 * mp - m) -
    0.00017 * Math.sin(om);
  return (jde + c + rest - JD_UNIX_EPOCH) * DAY_MS;
}

/** Primer día UTC (`AAAA-MM-DD`) que contiene el instante. */
function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Luna llena o nueva de un día: el evento cae dentro de ese día (en UTC, igual para todos).
 */
export function specialMoonDay(day: string): 'full' | 'new' | null {
  const noon = dayNoonUtc(day);
  const k0 = Math.round((noon - KNOWN_NEW_MOON_MS) / DAY_MS / SYNODIC_DAYS);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    if (utcDay(trueMoonEvent(k)) === day) return 'new';
    if (utcDay(trueMoonEvent(k + 0.5)) === day) return 'full';
  }
  return null;
}

/**
 * Fase de un día (a mediodía UTC). El nombre "llena" o "nueva" queda solo para el día del
 * evento exacto; los vecinos se nombran gibosa o creciente/menguante.
 */
export function moonPhaseForDay(day: string): MoonPhase {
  const phase = moonPhase(dayNoonUtc(day));
  const special = specialMoonDay(day);
  if (special) return { ...phase, name: special };
  let name = phase.name;
  if (name === 'full') name = phase.fraction < 0.5 ? 'waxing-gibbous' : 'waning-gibbous';
  if (name === 'new') name = phase.fraction > 0.5 ? 'waning-crescent' : 'waxing-crescent';
  return { ...phase, name };
}

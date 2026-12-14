/**
 * Estaciones del año: equinoccios y solsticios (Meeus, "Astronomical Algorithms", cap. 27,
 * años 2000–3000, error de un minuto) y la estación de un día según el hemisferio.
 * Funciones puras.
 */

export type Hemisphere = 'north' | 'south';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
/** Eventos en orden del año: equinoccio de marzo, solsticio de junio, de septiembre, de diciembre. */
export type SolarEvent =
  'march-equinox' | 'june-solstice' | 'september-equinox' | 'december-solstice';

const SOLAR_EVENTS: readonly SolarEvent[] = [
  'march-equinox',
  'june-solstice',
  'september-equinox',
  'december-solstice',
];

/** Coeficientes de JDE0 (tabla 27.B) por evento: a0 + a1·Y + a2·Y² + a3·Y³ + a4·Y⁴. */
const MEAN: readonly (readonly [number, number, number, number, number])[] = [
  [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
  [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
];

/** Términos periódicos (tabla 27.C): A, B (grados), C (grados por siglo). */
const PERIODIC: readonly (readonly [number, number, number])[] = [
  [485, 324.96, 1934.136],
  [203, 337.23, 32964.467],
  [199, 342.08, 20.186],
  [182, 27.85, 445267.112],
  [156, 73.14, 45036.886],
  [136, 171.52, 22518.443],
  [77, 222.54, 65928.934],
  [74, 296.72, 3034.906],
  [70, 243.58, 9037.513],
  [58, 119.81, 33718.147],
  [52, 297.17, 150.678],
  [50, 21.02, 2281.226],
  [45, 247.54, 29929.562],
  [44, 325.15, 31555.956],
  [29, 60.93, 4443.417],
  [18, 155.12, 67555.328],
  [17, 288.79, 4562.452],
  [16, 198.04, 62894.029],
  [14, 199.76, 31436.921],
  [12, 95.39, 14577.848],
  [12, 287.11, 31931.756],
  [12, 320.81, 34777.259],
  [9, 227.73, 1222.114],
  [8, 15.45, 16859.074],
];

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const JD_UNIX_EPOCH = 2440587.5;

/** Instante (ms UTC) de un equinoccio o solsticio de un año (2000–3000; ΔT ignorado). */
export function solarEventTime(year: number, event: SolarEvent): number {
  const [a0, a1, a2, a3, a4] = MEAN[SOLAR_EVENTS.indexOf(event)] ?? [0, 0, 0, 0, 0];
  const y = (year - 2000) / 1000;
  const jde0 = a0 + a1 * y + a2 * y ** 2 + a3 * y ** 3 + a4 * y ** 4;
  const t = (jde0 - 2451545) / 36525;
  const w = (35999.373 * t - 2.47) * RAD;
  const dl = 1 + 0.0334 * Math.cos(w) + 0.0007 * Math.cos(2 * w);
  let s = 0;
  for (const [a, b, c] of PERIODIC) s += a * Math.cos((b + c * t) * RAD);
  const jde = jde0 + (0.00001 * s) / dl;
  return (jde - JD_UNIX_EPOCH) * DAY_MS;
}

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Si el día (`AAAA-MM-DD`, en UTC: igual para todos) es un equinoccio o solsticio. */
export function solarEventOn(day: string): SolarEvent | null {
  const year = Number(day.slice(0, 4));
  return SOLAR_EVENTS.find((e) => utcDay(solarEventTime(year, e)) === day) ?? null;
}

/** Estación astronómica del día en un hemisferio. */
export function seasonOf(day: string, hemisphere: Hemisphere): Season {
  const year = Number(day.slice(0, 4));
  // Índice del último evento ya ocurrido (el mismo día cuenta): -1 si es antes de marzo.
  let index = -1;
  SOLAR_EVENTS.forEach((e, i) => {
    if (utcDay(solarEventTime(year, e)) <= day) index = i;
  });
  const north: readonly Season[] = ['winter', 'spring', 'summer', 'autumn', 'winter'];
  const season = north[index + 1] ?? 'winter';
  if (hemisphere === 'north') return season;
  const flip: Readonly<Record<Season, Season>> = {
    spring: 'autumn',
    summer: 'winter',
    autumn: 'spring',
    winter: 'summer',
  };
  return flip[season];
}

/** Nombre del evento visto desde un hemisferio: el solsticio de junio es de verano en el norte. */
export function solarEventKind(
  event: SolarEvent,
  hemisphere: Hemisphere,
): 'spring-equinox' | 'summer-solstice' | 'autumn-equinox' | 'winter-solstice' {
  const north = {
    'march-equinox': 'spring-equinox',
    'june-solstice': 'summer-solstice',
    'september-equinox': 'autumn-equinox',
    'december-solstice': 'winter-solstice',
  } as const;
  const south = {
    'march-equinox': 'autumn-equinox',
    'june-solstice': 'winter-solstice',
    'september-equinox': 'spring-equinox',
    'december-solstice': 'summer-solstice',
  } as const;
  return (hemisphere === 'north' ? north : south)[event];
}

/** Husos horarios del hemisferio sur (prefijos o nombres completos de la base IANA). */
const SOUTH_ZONES = [
  'America/Argentina',
  'America/Buenos_Aires',
  'America/Cordoba',
  'America/Mendoza',
  'America/Montevideo',
  'America/Asuncion',
  'America/Santiago',
  'America/Punta_Arenas',
  'America/Sao_Paulo',
  'America/La_Paz',
  'America/Lima',
  'Antarctica/',
  'Atlantic/Stanley',
  'Australia/',
  'Pacific/Auckland',
  'Pacific/Chatham',
  'Pacific/Fiji',
  'Pacific/Tongatapu',
  'Pacific/Easter',
  'Africa/Johannesburg',
  'Africa/Maputo',
  'Africa/Harare',
  'Africa/Lusaka',
  'Africa/Windhoek',
  'Africa/Gaborone',
  'Indian/Mauritius',
  'Indian/Reunion',
  'Indian/Antananarivo',
];

/** Hemisferio probable por el huso horario del dispositivo (sin pedir la ubicación). */
export function hemisphereFromTimeZone(zone: string): Hemisphere {
  return SOUTH_ZONES.some((z) => zone === z || zone.startsWith(z.endsWith('/') ? z : `${z}/`))
    ? 'south'
    : 'north';
}

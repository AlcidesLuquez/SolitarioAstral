import { isRecord } from './storage';

export interface Settings {
  /** Idioma elegido a mano; si no hay, se detecta del dispositivo. */
  readonly locale: 'es' | 'ru' | null;
  readonly autoFoundation: boolean;
  /** Repartir solo manos verificadas como ganables. */
  readonly winnableOnly: boolean;
  readonly showTimer: boolean;
  /** Índices grandes en todas las cartas (accesibilidad). */
  readonly largeIndices: boolean;
  readonly sound: boolean;
  /** Última variante jugada. */
  readonly variant: string;
  /** Últimas opciones elegidas por variante (sin validar: las valida cada variante). */
  readonly optionsByVariant: Readonly<Record<string, unknown>>;
  /** Variantes cuya ayuda de práctica ya se mostró sola una vez. */
  readonly helpSeen: readonly string[];
  /** Luna del día y matiz de la estación en la mesa (v2). */
  readonly ambience: boolean;
  /** Hemisferio para las estaciones; `auto` lo deduce del huso horario. */
  readonly hemisphere: 'auto' | 'north' | 'south';
  /** Coleccionables elegidos (se validan contra lo desbloqueado al usarlos). */
  readonly back: string;
  readonly table: string;
  readonly orla: string;
  /** Mostrar el puntaje en la barra de estado (v2). */
  readonly showScore: boolean;
  /** Sonido ambiente de bosque de noche (v2). */
  readonly ambientSound: boolean;
  /** Velocidad de las animaciones de cartas: normal (algo más lenta) o rápida (la de 1.x). */
  readonly animationSpeed: 'normal' | 'fast';
  /** Spider: atenuar las escaleras que quedaron tapadas al repartir. */
  readonly dimBlocked: boolean;
  /** Volumen de los sonidos, de 0 a 1. */
  readonly volume: number;
}

export const DEFAULT_SETTINGS: Settings = {
  locale: null,
  autoFoundation: true,
  winnableOnly: false,
  showTimer: false,
  largeIndices: false,
  sound: false,
  variant: 'klondike',
  optionsByVariant: {},
  helpSeen: [],
  ambience: true,
  hemisphere: 'auto',
  back: 'classic',
  table: 'night',
  orla: 'none',
  showScore: false,
  ambientSound: false,
  animationSpeed: 'normal',
  dimBlocked: true,
  volume: 0.8,
};

export function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return DEFAULT_SETTINGS;
  const { locale, autoFoundation, winnableOnly, showTimer, largeIndices, sound } = value;
  const { variant, optionsByVariant, helpSeen, ambience, hemisphere, back, table, orla } = value;
  const { showScore, ambientSound, animationSpeed, dimBlocked, volume } = value;
  const id = (v: unknown, fallback: string): string =>
    typeof v === 'string' && /^[a-z]{1,20}$/.test(v) ? v : fallback;
  return {
    locale: locale === 'es' || locale === 'ru' ? locale : null,
    autoFoundation: typeof autoFoundation === 'boolean' ? autoFoundation : true,
    winnableOnly: winnableOnly === true,
    showTimer: showTimer === true,
    largeIndices: largeIndices === true,
    sound: sound === true,
    variant: typeof variant === 'string' ? variant : DEFAULT_SETTINGS.variant,
    optionsByVariant: isRecord(optionsByVariant) ? optionsByVariant : {},
    helpSeen: Array.isArray(helpSeen)
      ? helpSeen.filter((v): v is string => typeof v === 'string')
      : [],
    ambience: typeof ambience === 'boolean' ? ambience : true,
    hemisphere: hemisphere === 'north' || hemisphere === 'south' ? hemisphere : 'auto',
    back: id(back, 'classic'),
    table: id(table, 'night'),
    orla: id(orla, 'none'),
    showScore: showScore === true,
    ambientSound: ambientSound === true,
    animationSpeed: animationSpeed === 'fast' ? 'fast' : 'normal',
    dimBlocked: typeof dimBlocked === 'boolean' ? dimBlocked : true,
    volume:
      typeof volume === 'number' && Number.isFinite(volume)
        ? Math.min(1, Math.max(0, volume))
        : 0.8,
  };
}

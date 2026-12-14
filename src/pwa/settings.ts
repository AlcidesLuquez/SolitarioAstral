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
};

export function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return DEFAULT_SETTINGS;
  const { locale, autoFoundation, winnableOnly, showTimer, largeIndices, sound } = value;
  const { variant, optionsByVariant, helpSeen, ambience, hemisphere } = value;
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
  };
}

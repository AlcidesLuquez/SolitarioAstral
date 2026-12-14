import { isRecord } from './storage';

export interface Settings {
  /** Idioma elegido a mano; si no hay, se detecta del dispositivo. */
  readonly locale: 'es' | 'ru' | null;
  readonly autoFoundation: boolean;
  /** Última variante jugada. */
  readonly variant: string;
  /** Últimas opciones elegidas por variante (sin validar: las valida cada variante). */
  readonly optionsByVariant: Readonly<Record<string, unknown>>;
}

export const DEFAULT_SETTINGS: Settings = {
  locale: null,
  autoFoundation: true,
  variant: 'klondike',
  optionsByVariant: {},
};

export function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return DEFAULT_SETTINGS;
  const { locale, autoFoundation, variant, optionsByVariant } = value;
  return {
    locale: locale === 'es' || locale === 'ru' ? locale : null,
    autoFoundation: typeof autoFoundation === 'boolean' ? autoFoundation : true,
    variant: typeof variant === 'string' ? variant : DEFAULT_SETTINGS.variant,
    optionsByVariant: isRecord(optionsByVariant) ? optionsByVariant : {},
  };
}

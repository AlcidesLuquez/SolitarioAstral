import type { Locale } from '../../design/labels';
import { es, esPlurals, type MessageKey, type PluralKey } from './es';
import { ru, ruPlurals } from './ru';

export type { Locale } from '../../design/labels';
export type { MessageKey, PluralKey } from './es';

const MESSAGES: Readonly<Record<Locale, Readonly<Record<MessageKey, string>>>> = { es, ru };

/** Idioma preferido del dispositivo: ruso si alguno de sus idiomas lo es; si no, español. */
export function detectLocale(languages: readonly string[]): Locale {
  return languages.some((l) => l.toLowerCase().startsWith('ru')) ? 'ru' : 'es';
}

function interpolate(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export interface Translator {
  readonly locale: Locale;
  t(key: MessageKey, params?: Readonly<Record<string, string | number>>): string;
  plural(key: PluralKey, n: number): string;
}

export function createTranslator(locale: Locale): Translator {
  const rules = new Intl.PluralRules(locale);
  return {
    locale,
    t: (key, params = {}) => interpolate(MESSAGES[locale][key], params),
    plural: (key, n) => {
      const category = rules.select(n);
      let template: string;
      if (locale === 'ru') {
        const forms = ruPlurals[key];
        template =
          category === 'one' || category === 'few' || category === 'many'
            ? forms[category]
            : forms.other;
      } else {
        const forms = esPlurals[key];
        template = category === 'one' ? forms.one : forms.other;
      }
      return interpolate(template, { n });
    },
  };
}

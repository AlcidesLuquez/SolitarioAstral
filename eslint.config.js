// @ts-check
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Globals y APIs prohibidas dentro del motor (debe ser puro y determinístico). */
const engineForbiddenGlobals = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'crypto',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'performance',
  'Date',
].map((name) => ({
  name,
  message: 'El motor es puro: el tiempo, el azar y el entorno entran como parámetros.',
}));

export default defineConfig(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true },
      globals: { ...globals.browser },
    },
    rules: {
      // Un `default` explícito cuenta como exhaustivo (p. ej. rangos numéricos con casos especiales).
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Archivos JS de configuración: sin reglas con información de tipos.
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['src/engine/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-globals': ['error', ...engineForbiddenGlobals],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Usar el PRNG con semilla de core/rng.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/ui/**', '**/design/**', '**/pwa/**'],
              message: 'El motor no depende de la UI, el diseño ni la PWA.',
            },
          ],
        },
      ],
    },
  },
);

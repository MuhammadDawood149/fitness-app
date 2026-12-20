// ESLint "flat config". It lints every TypeScript and JavaScript file in the repo.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import i18next from 'eslint-plugin-i18next';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/.expo/**', 'coverage/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Small helper scripts and config files run on Node.
    files: ['**/scripts/**/*.mjs', '*.config.js'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
  {
    // The app: React's rules for hooks (call them at the top level, list effect dependencies).
    files: ['apps/mobile/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // NFR-0.8: screens and components may not contain text typed directly; it must come from a
    // translation key (t('...')). Tests are exempt: they look for the translated text.
    files: ['apps/mobile/src/app/**/*.tsx', 'apps/mobile/src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': {
            // Props that hold codes for the computer, not words for the user.
            exclude: [
              'testID',
              'name',
              'href',
              'style',
              'keyboardType',
              'autoComplete',
              'textContentType',
              'autoCapitalize',
              'returnKeyType',
              'accessibilityRole',
              'role',
              'inputMode',
              'enterKeyHint',
            ],
          },
        },
      ],
    },
  },
  // Turns off style rules that would fight with Prettier. Must stay last.
  prettier,
);

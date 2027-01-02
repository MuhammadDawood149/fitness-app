// ESLint "flat config". It lints every TypeScript and JavaScript file in the repo.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import i18next from 'eslint-plugin-i18next';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.next/**',
      '**/out/**',
      '**/next-env.d.ts',
      '**/.expo/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Small helper scripts and config files run on Node.
    files: ['**/scripts/**/*.mjs', '*.config.js'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly', URL: 'readonly' },
    },
  },
  {
    // The app: React's rules for hooks (call them at the top level, list effect dependencies).
    files: ['apps/mobile/**/*.{ts,tsx}', 'apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // NFR-0.8: screens and components may not contain text typed directly; it must come from a
    // translation key (t('...')). Tests are exempt: they look for the translated text.
    files: [
      'apps/mobile/src/app/**/*.tsx',
      'apps/mobile/src/components/**/*.tsx',
      'apps/mobile/src/onboarding/**/*.tsx',
      'apps/mobile/src/forms/**/*.tsx',
      'apps/mobile/src/food/**/*.tsx',
      'apps/mobile/src/gym/**/*.tsx',
      'apps/mobile/src/profile/**/*.tsx',
    ],
    ignores: ['**/*.test.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          // Text between tags is always checked. Of the props, only those a user reads or hears;
          // the rest (variant="link", size="large", routes) are codes for the computer.
          'jsx-attributes': {
            include: [
              'label',
              'placeholder',
              'title',
              'message',
              'accessibilityLabel',
              'accessibilityHint',
              'aria-label',
              'alt',
            ],
          },
        },
      ],
    },
  },
  // Turns off style rules that would fight with Prettier. Must stay last.
  prettier,
);

// ESLint "flat config". It lints every TypeScript and JavaScript file in the repo.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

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
  // Turns off style rules that would fight with Prettier. Must stay last.
  prettier,
);

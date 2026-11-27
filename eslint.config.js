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
  // Turns off style rules that would fight with Prettier. Must stay last.
  prettier,
);

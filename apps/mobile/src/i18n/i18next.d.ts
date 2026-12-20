// Makes t('some.key') type-checked against en.json: a misspelt key fails `npm run typecheck`.
import 'i18next';
import type en from './en.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}

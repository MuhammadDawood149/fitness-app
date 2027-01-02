// Translations (FR-0.25, SRS section 7). Every piece of screen text comes from a key in en.json;
// a CI lint rule fails if a screen contains text typed directly (NFR-0.8).
// ur.json has the same keys (NFR-7.1); language.ts decides which of the two is used.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import { language } from './language';
import ur from './ur.json';

export const resources = { en: { translation: en }, ur: { translation: ur } } as const;

// Every key in en.json as a dotted path, e.g. 'auth.errors.invalidCredentials'.
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type TranslationKey = Leaves<typeof en>;

void i18n.use(initReactI18next).init({
  resources,
  lng: language,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes text
});

export default i18n;

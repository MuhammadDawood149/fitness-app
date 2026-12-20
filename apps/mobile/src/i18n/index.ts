// Translations (FR-0.25, SRS section 7). Every piece of screen text comes from a key in en.json;
// a CI lint rule fails if a screen contains text typed directly (NFR-0.8).
// English is the only language in Phase 0; the phone's language is read so more can be added.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import en from './en.json';

export const resources = { en: { translation: en } } as const;

// Every key in en.json as a dotted path, e.g. 'auth.errors.invalidCredentials'.
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type TranslationKey = Leaves<typeof en>;
export const supportedLanguages = Object.keys(resources);

const phoneLanguage = getLocales()[0]?.languageCode ?? 'en';

void i18n.use(initReactI18next).init({
  resources,
  lng: supportedLanguages.includes(phoneLanguage) ? phoneLanguage : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes text
});

export default i18n;

// Names that come from the database in English and have a fixed Urdu word: servings ("1 plate"),
// ready-made plans and their days (FR-7.8). A name the user typed stays as it is.
import { language } from './language';
import words from './words-ur.json';

const urdu = new Map(Object.entries(words));

export const inLanguage = (name: string) => (language === 'ur' ? (urdu.get(name) ?? name) : name);

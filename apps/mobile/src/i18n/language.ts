// Which language the app is in, and with it the direction: Urdu reads from right to left.
//
// Android can only turn a layout around when the app starts. So the language never changes while
// the app is open: choosing another one saves it and restarts the app once (FR-7.2).
import { Alert, I18nManager } from 'react-native';
import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { languageSchema, type Language } from '@easyfit/shared';

const CHOSEN = 'easyfit.language';
/** Chosen on this phone, and not yet saved in the account. */
const UNSENT = 'easyfit.language-unsent';
/** The language the layout was last turned around for. */
const TURNED = 'easyfit.language-turned';

/** What the user chose, or else what the phone uses (FR-7.1). */
function firstLanguage(): Language {
  try {
    const saved = languageSchema.safeParse(SecureStore.getItem(CHOSEN));
    if (saved.success) return saved.data;
  } catch {
    // Not readable: use the phone's language.
  }
  return getLocales()[0]?.languageCode === 'ur' ? 'ur' : 'en';
}

export const language = firstLanguage();

function setDirection(next: Language) {
  // Without allowRTL(false), English would be turned around on a phone in Urdu or Arabic.
  I18nManager.allowRTL(next === 'ur');
  I18nManager.forceRTL(next === 'ur');
}

/** Used once, when the app starts: turns the layout around if it doesn't fit the language. */
export function startLanguage() {
  if (I18nManager.isRTL === (language === 'ur')) return;
  try {
    // Only once for each language: a phone that can't do it must not restart for ever.
    if (SecureStore.getItem(TURNED) === language) return;
    SecureStore.setItem(TURNED, language);
  } catch {
    return;
  }
  setDirection(language);
  void reloadAppAsync();
}

async function restartIn(next: Language, own: boolean) {
  await SecureStore.setItemAsync(CHOSEN, next);
  if (own) await SecureStore.setItemAsync(UNSENT, next);
  await SecureStore.setItemAsync(TURNED, next);
  setDirection(next);
  await reloadAppAsync();
}

type Words = { notice: string; restart: string; cancel?: string };

/** Says in one line that the app restarts, and then does it. `own`: chosen here, by the user. */
export function askRestart(next: Language, { notice, restart, cancel }: Words, own: boolean) {
  Alert.alert(notice, undefined, [
    ...(cancel ? [{ text: cancel, style: 'cancel' as const }] : []),
    { text: restart, onPress: () => void restartIn(next, own) },
  ]);
}

export const readUnsent = () => SecureStore.getItemAsync(UNSENT);
export const forgetUnsent = () => SecureStore.deleteItemAsync(UNSENT);

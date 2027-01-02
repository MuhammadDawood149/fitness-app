import { I18nManager } from 'react-native';

/** Drawings are made for a screen that reads from the left; in Urdu they are shown in a mirror. */
export const mirrored = {
  direction: 'ltr',
  transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }],
} as const;

// Colours, spacing and text sizes used across the app, so every screen looks the same.
// The values come from the approved design (design/easyfit-2.html).
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const light = {
  background: '#E9E6E4',
  /** The wall behind the 3D body, and the light on it. */
  studioTop: '#DAD7D5',
  studioBottom: '#CFCBC8',
  studioLight: '#F6F5F4',
  /** Cards, tiles and input fields. */
  surface: '#D9D6D4',
  /** Buttons that are not the main one: a see-through tint, so they show on every background. */
  tile: '#0B090814',
  text: '#0B0908',
  textMuted: '#57514E',
  /** Chosen things, icons and progress. */
  primary: '#0B0908',
  onPrimary: '#F4F0ED',
  border: '#C4BEBA',
  /** The big dark buttons and the bar at the bottom: dark in both looks. */
  bar: '#1D1A18',
  barPressed: '#38322F',
  onBar: '#F4F0ED',
  accent: '#FF5A1F',
  onAccent: '#0B0908',
  danger: '#A8201A',
  dangerSurface: '#F1D9D5',
};
export type Colors = typeof light;

const dark: Colors = {
  background: '#0B0908',
  studioTop: '#0B0908',
  studioBottom: '#0B0908',
  studioLight: '#2A2623',
  surface: '#23201E',
  tile: '#F4F0ED1A',
  text: '#F4F0ED',
  textMuted: '#A8A09B',
  primary: '#F4F0ED',
  onPrimary: '#0B0908',
  border: '#3A3431',
  bar: '#37312E',
  barPressed: '#4F4743',
  onBar: '#F4F0ED',
  accent: '#FF5A1F',
  onAccent: '#0B0908',
  danger: '#FF9A8F',
  dangerSurface: '#3B1916',
};
export const palettes = { light, dark };
export type Look = keyof typeof palettes;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 20, xl: 32 } as const;

export const radius = { md: 24, sheet: 32, pill: 999 } as const;

export const fontSize = { small: 15, body: 17, title: 40, big: 62, hero: 92 } as const;

export const font = {
  text: 'Barlow',
  headline: 'Barlow Condensed',
  urdu: 'Noto Nastaliq Urdu',
} as const;

// Android's minimum comfortable touch size.
export const touchSize = 48;
/** Buttons used during a workout (NFR-2.4). */
export const workoutTouchSize = 56;

// ---------- light or dark ----------

const STORED_AS = 'easyfit.look';

/** What the user chose, or else what the phone uses. */
function firstLook(): Look {
  try {
    const saved = SecureStore.getItem(STORED_AS);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Not readable: use the phone's setting.
  }
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

let look: Look = firstLook();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getLook = () => look;
export const useLook = () => useSyncExternalStore(subscribe, getLook);
export const useColors = (): Colors => palettes[useLook()];

export function setLook(next: Look) {
  look = next;
  listeners.forEach((listener) => listener());
  void SecureStore.setItemAsync(STORED_AS, next).catch(() => undefined);
}

/** Styles that need colours: made once for light and once for dark. */
export function themed<T>(make: (colors: Colors) => T): () => T {
  const made: Partial<Record<Look, T>> = {};
  return function useStyles() {
    const now = useLook();
    return (made[now] ??= make(palettes[now]));
  };
}

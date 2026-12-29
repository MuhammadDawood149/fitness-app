// Colours, spacing and text sizes used across the app, so every screen looks the same.
export const colors = {
  background: '#FFFFFF',
  surface: '#F4F7F5',
  text: '#16201B',
  textMuted: '#5B6B63',
  primary: '#1F9D55',
  primaryPressed: '#17804A',
  onPrimary: '#FFFFFF',
  border: '#D5DED9',
  danger: '#C0392B',
  dangerSurface: '#FDECEA',
  success: '#1F7A45',
  successSurface: '#E6F5EC',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { md: 12, pill: 999 } as const;

export const fontSize = { small: 14, body: 16, title: 26, hero: 34 } as const;

// Android's minimum comfortable touch size.
export const touchSize = 48;
/** Buttons used during a workout (NFR-2.4). */
export const workoutTouchSize = 56;

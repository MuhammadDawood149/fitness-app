// The drop of black liquid at the top of a screen. A tap lets it shoot over the whole screen, and
// the app goes from light to dark; the next tap pulls it back.
import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LiquidWave } from '@/body/LiquidWave';
import { getStage } from '@/body/stage';
import { useCalm } from '@/body/use-calm';
import { setLook, themed, touchSize, useLook, type Look } from '@/theme';

let goingTo: Look | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
function go(to: Look | null) {
  goingTo = to;
  listeners.forEach((listener) => listener());
}

export function ThemeSwitch() {
  const styles = useStyles();
  const { t } = useTranslation();
  const look = useLook();
  const calm = useCalm();
  const other: Look = look === 'dark' ? 'light' : 'dark';
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t('theme.dark')}
      accessibilityState={{ checked: look === 'dark' }}
      onPress={() => {
        if (goingTo) return;
        // Less movement wanted, or no graphics chip for it: change at once.
        if (calm || getStage().failed) setLook(other);
        else go(other);
      }}
      style={({ pressed }) => [styles.touch, pressed && styles.pressed]}
    >
      <View style={styles.drop} />
    </Pressable>
  );
}

/** The liquid itself; it lies over all screens, so it is in the root layout. */
export function ThemeWave() {
  const to = useSyncExternalStore(subscribe, () => goingTo);
  if (!to) return null;
  return (
    <LiquidWave toNight={to === 'dark'} onCovered={() => setLook(to)} onDone={() => go(null)} />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    touch: { width: touchSize, height: touchSize, alignItems: 'center', justifyContent: 'center' },
    pressed: { transform: [{ scaleX: 1.4 }, { scaleY: 0.6 }] },
    drop: {
      width: 26,
      height: 26,
      borderTopLeftRadius: 15,
      borderTopRightRadius: 11,
      borderBottomLeftRadius: 12,
      borderBottomRightRadius: 14,
      backgroundColor: colors.primary,
    },
  }),
);

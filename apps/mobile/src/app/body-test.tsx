// Only in test builds: shows the body in every pose and measures how fast this phone draws it.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { LiquidWave } from '@/body/LiquidWave';
import { speed } from '@/body/speed';
import { useBody, type BodyWish } from '@/body/stage';
import { Button } from '@/components/Button';
import { fontSize, spacing, themed } from '@/theme';

const STAND: BodyWish = { x: 250, feetY: 600, size: 285, turn: -0.42 };
const LIFT: BodyWish = { x: 195, feetY: 560, size: 210, turn: -0.4, amount: 'loop', barKg: 60 };
const WISHES = {
  stand: STAND,
  half: { ...STAND, liquid: 0.5 },
  full: { ...STAND, liquid: 1 },
  slices: { ...STAND, slices: true },
  close: { x: 195, feetY: 1118, size: 570, turn: -0.3, cutBelow: 1.335 },
  press: { ...LIFT, pose: 'press', turn: -0.12 },
  squat: { ...LIFT, pose: 'squat', turn: -0.75 },
  curl: { ...LIFT, pose: 'curl', turn: -0.55 },
  deadlift: { ...LIFT, pose: 'deadlift', turn: -0.85 },
} as const satisfies Record<string, BodyWish>;
type WishName = keyof typeof WISHES;
const NAMES = Object.keys(WISHES) as WishName[];

export default function BodyTest() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [name, setName] = useState<WishName>('stand');
  const [night, setNight] = useState(false);
  const [wave, setWave] = useState(false);
  const [measured, setMeasured] = useState({ ...speed });
  const [broken, setBroken] = useState(false);
  useBody(WISHES[name]);
  // To try the crash reports (T6-11).
  if (broken) throw new Error('Crash test for "Ali", 81.5 kg');

  useEffect(() => {
    const timer = setInterval(() => setMeasured({ ...speed }), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.speed}>
        {measured.problem ||
          t('bodyTest.speed', {
            perSecond: Math.round(measured.perSecond),
            picture: measured.picture.toFixed(1),
            ready: Math.round(measured.ready),
          })}
      </Text>
      <View style={styles.space} />
      <View>
        <ScrollView horizontal contentContainerStyle={styles.buttons}>
          {NAMES.map((n) => (
            <Button
              key={n}
              label={t(`bodyTest.${n}`)}
              variant={n === name ? 'primary' : 'secondary'}
              onPress={() => setName(n)}
            />
          ))}
        </ScrollView>
      </View>
      <View style={styles.buttons}>
        <Button label={t('bodyTest.liquid')} onPress={() => setWave(true)} disabled={wave} />
        <Button label={t('bodyTest.crash')} variant="danger" onPress={() => setBroken(true)} />
        <Button label={t('common.back')} variant="secondary" onPress={() => router.back()} />
      </View>
      {wave ? (
        <LiquidWave
          toNight={!night}
          onCovered={() => undefined}
          onDone={() => {
            setWave(false);
            setNight(!night);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    screen: { flex: 1 },
    speed: { padding: spacing.md, fontSize: fontSize.body, color: colors.text },
    space: { flex: 1 },
    buttons: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  }),
);

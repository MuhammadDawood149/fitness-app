// The end of the rest (FR-2.17). While the app is open the phone vibrates. With the screen off, or
// in another app, it is a notification that the phone itself shows at the right time (P2-D-11).
import { useEffect } from 'react';
import { AppState, Vibration } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { useTranslation } from 'react-i18next';
import type * as NotificationsModule from 'expo-notifications';
import { useWorkouts } from './workouts';

const ID = 'rest';
const VIBRATION = [0, 400, 200, 400];

/** Null in a build made before this package was added: loading it would crash the app. */
function notifications(): typeof NotificationsModule | null {
  if (!requireOptionalNativeModule('ExpoNotificationScheduler')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as typeof NotificationsModule;
}

/** The user is asked at most once each time the app runs. */
let asked = false;
async function mayNotify(module: typeof NotificationsModule): Promise<boolean> {
  const { granted, canAskAgain } = await module.getPermissionsAsync();
  if (granted || !canAskAgain || asked) return granted;
  asked = true;
  return (await module.requestPermissionsAsync()).granted;
}

// One after another, so a cancelled alert can't come back because it was still being made.
let line: Promise<unknown> = Promise.resolve();
const inOrder = (job: () => Promise<unknown>) => {
  // The timer in the app works without notifications, so a problem here is no reason to stop.
  line = line.then(job).catch(() => undefined);
};

function schedule(endsAt: number, title: string, body: string) {
  inOrder(async () => {
    const module = notifications();
    if (!module) return;
    // Android only asks for permission once there is a channel.
    await module.setNotificationChannelAsync(ID, {
      name: title,
      importance: module.AndroidImportance.HIGH,
      vibrationPattern: VIBRATION,
    });
    if (!(await mayNotify(module)) || endsAt <= Date.now()) return;
    await module.scheduleNotificationAsync({
      identifier: ID,
      content: { title, body, sound: true },
      trigger: { type: module.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId: ID },
    });
  });
}
const cancel = () => inOrder(async () => notifications()?.cancelScheduledNotificationAsync(ID));

/** Used once, in the root layout, so it also works when another screen is open. */
export function useRestAlert() {
  const { t } = useTranslation();
  const endsAt = useWorkouts().ongoing?.restEndsAt ?? null;

  useEffect(() => {
    if (endsAt === null || endsAt <= Date.now()) return;
    schedule(endsAt, t('gym.workout.restOver'), t('gym.workout.restOverBody'));
    const timer = setTimeout(() => {
      if (AppState.currentState === 'active') Vibration.vibrate(VIBRATION);
    }, endsAt - Date.now());
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [endsAt, t]);
}

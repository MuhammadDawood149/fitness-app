// The end of the rest (FR-2.17). While the app is open the phone vibrates. With the screen off, or
// in another app, it is a notification that the phone itself shows at the right time (P2-D-11).
import { useEffect } from 'react';
import { AppState, Vibration } from 'react-native';
import { useTranslation } from 'react-i18next';
import type * as NotificationsModule from 'expo-notifications';
import { inOrder as newQueue, notifications } from '@/lib/notifications';
import { useWorkouts } from './workouts';

const ID = 'rest';
const VIBRATION = [0, 400, 200, 400];

/** The user is asked at most once each time the app runs. */
let asked = false;
async function mayNotify(module: typeof NotificationsModule): Promise<boolean> {
  const { granted, canAskAgain } = await module.getPermissionsAsync();
  if (granted || !canAskAgain || asked) return granted;
  asked = true;
  return (await module.requestPermissionsAsync()).granted;
}

const inOrder = newQueue();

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

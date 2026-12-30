// Reminders on this phone (FR-6.8). The choices stay on the phone, like the reminders themselves
// (P6-D-4).
import { useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { dayKey } from '@/food/keys';
import { useKnownPlan } from '@/gym/queries';
import { api } from '@/lib/api';
import { useToday } from '@/lib/dates';
import { inOrder, notifications } from '@/lib/notifications';
import { useDayProgress } from '@/progress/queries';
import { DEFAULT_REMINDERS, remindersFor, reminderSettingsSchema } from './schedule';
import type { Reminder, ReminderSettings } from './schedule';

const KEY = ['reminders'];
const PREFIX = 'reminder-';
const CHANNEL = 'reminders';
const storeKey = (userId: string) => `easyfit.reminders.${userId}`;
const queue = inOrder();

async function read(userId: string): Promise<ReminderSettings> {
  try {
    const saved: unknown = JSON.parse((await SecureStore.getItemAsync(storeKey(userId))) ?? '');
    return reminderSettingsSchema.parse(saved);
  } catch {
    return DEFAULT_REMINDERS; // nothing saved yet, or it can't be read
  }
}

export function useReminderSettings() {
  const userId = useAuth().session?.user.id;
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => read(userId ?? ''),
    enabled: userId !== undefined,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const save = (next: ReminderSettings) => {
    client.setQueryData(KEY, next);
    if (userId)
      void SecureStore.setItemAsync(storeKey(userId), JSON.stringify(next)).catch(() => undefined);
  };
  return { settings: data, save };
}

/** Asks for permission if the phone hasn't been asked yet. False: the user must use its settings. */
export async function allowReminders(channelName: string): Promise<boolean> {
  const module = notifications();
  if (!module) return false;
  // Android only asks for permission once there is a channel.
  await module.setNotificationChannelAsync(CHANNEL, {
    name: channelName,
    importance: module.AndroidImportance.DEFAULT,
  });
  const { granted, canAskAgain } = await module.getPermissionsAsync();
  return granted || (canAskAgain && (await module.requestPermissionsAsync()).granted);
}

function momentOf({ date, time }: Reminder): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day, Math.floor(time / 60), time % 60);
}

/** Puts exactly these reminders in the phone, instead of the ones that were there. */
function plan(reminders: Reminder[], textOf: (kind: Reminder['kind']) => string) {
  queue(async () => {
    const module = notifications();
    if (!module) return;
    const old = await module.getAllScheduledNotificationsAsync();
    for (const { identifier } of old)
      if (identifier.startsWith(PREFIX)) await module.cancelScheduledNotificationAsync(identifier);
    if (reminders.length === 0 || !(await module.getPermissionsAsync()).granted) return;
    for (const reminder of reminders)
      await module.scheduleNotificationAsync({
        identifier: `${PREFIX}${reminder.date}-${reminder.kind}`,
        content: { title: textOf(reminder.kind) },
        trigger: {
          type: module.SchedulableTriggerInputTypes.DATE,
          date: momentOf(reminder),
          channelId: CHANNEL,
        },
      });
  });
}

/** Used once, in the root layout. Signed out: no reminders. */
export function useReminders(finished: boolean) {
  const { t } = useTranslation();
  const { loading, session } = useAuth();
  const { settings } = useReminderSettings();
  const today = useToday();
  const myPlan = useKnownPlan();
  // Only what is known already: this asks for nothing.
  const day = useQuery({
    queryKey: dayKey(today),
    queryFn: () => api.day(today),
    enabled: false,
  }).data;
  const checkedIn = useDayProgress(day)?.checkedIn === true;
  const signedOut = !loading && session === null;

  useEffect(() => {
    if (signedOut) return plan([], () => '');
    if (!finished || !settings) return;
    const now = new Date();
    const workoutDays = (myPlan?.days ?? []).flatMap(({ weekday, exercises }) =>
      weekday !== null && exercises.length > 0 ? [weekday] : [],
    );
    const time = now.getHours() * 60 + now.getMinutes();
    plan(remindersFor(settings, { date: today, time, checkedIn, workoutDays }), (kind) =>
      t(`reminders.texts.${kind}`),
    );
  }, [signedOut, finished, settings, today, myPlan, checkedIn, t]);
}

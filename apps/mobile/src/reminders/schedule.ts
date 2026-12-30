// Which reminders come when (FR-6.8, FR-6.9), as plain rules without the phone's clock.
import { z } from 'zod';
import { addDays, weekdayOf } from '@easyfit/shared';

/** Minutes after midnight. */
const timeSchema = z.number().int().min(0).max(1439);
const reminderSchema = z.object({ on: z.boolean(), time: timeSchema });
export const reminderSettingsSchema = z.object({
  workout: reminderSchema,
  checkIn: reminderSchema,
  summary: reminderSchema,
  lunch: reminderSchema,
  dinner: reminderSchema,
  quietFrom: timeSchema,
  quietUntil: timeSchema,
});
export type ReminderSettings = z.infer<typeof reminderSettingsSchema>;

/** The most important first: when a day has too many, the last ones don't come (P6-D-1). */
export const reminderKinds = ['workout', 'checkIn', 'summary', 'lunch', 'dinner'] as const;
export type ReminderKind = (typeof reminderKinds)[number];

export const MAX_A_DAY = 3;
/** They are planned again each time the app is opened. Who stops using it is left alone. */
export const DAYS_AHEAD = 14;

const at = (hour: number, on = false) => ({ on, time: hour * 60 });
export const DEFAULT_REMINDERS: ReminderSettings = {
  workout: at(8),
  checkIn: at(20),
  summary: at(9),
  lunch: at(14),
  dinner: at(21),
  quietFrom: 22 * 60,
  quietUntil: 7 * 60,
};

export function isQuiet(time: number, { quietFrom, quietUntil }: ReminderSettings): boolean {
  if (quietFrom <= quietUntil) return time >= quietFrom && time < quietUntil;
  return time >= quietFrom || time < quietUntil; // over midnight
}

export interface Reminder {
  kind: ReminderKind;
  date: string;
  time: number;
}

export interface Today {
  date: string;
  /** Minutes after midnight. */
  time: number;
  checkedIn: boolean;
  /** The weekdays of the plan. */
  workoutDays: readonly number[];
}

export function remindersFor(settings: ReminderSettings, today: Today): Reminder[] {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today.date, i)).flatMap((date) => {
    const isToday = date === today.date;
    const weekday = weekdayOf(date);
    return reminderKinds
      .filter((kind) => {
        const { on, time } = settings[kind];
        if (!on || isQuiet(time, settings)) return false;
        if (kind === 'workout') return today.workoutDays.includes(weekday);
        if (kind === 'summary') return weekday === 1;
        return !(kind === 'checkIn' && isToday && today.checkedIn);
      })
      .slice(0, MAX_A_DAY)
      .map((kind) => ({ kind, date, time: settings[kind].time }))
      .filter(({ time }) => !isToday || time > today.time);
  });
}

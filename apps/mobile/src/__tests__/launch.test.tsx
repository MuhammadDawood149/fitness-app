// Reminders, export, feedback and the update notice (Phase 6 SRS).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { strFromU8, unzipSync } from 'fflate';
import { addDays, weekdayOf } from '@easyfit/shared';
import { forgetUser } from '@/food/phone-copy';
import { exportZip, toCsv } from '@/launch/export-files';
import { localToday } from '@/lib/dates';
import { DAYS_AHEAD, DEFAULT_REMINDERS, isQuiet, remindersFor } from '@/reminders/schedule';
import type { ReminderSettings } from '@/reminders/schedule';
import { api, dayWith } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

type Planned = { identifier: string; content: { title: string; body?: string } };
const mockPhone = { granted: true, planned: [] as Planned[] };
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => ({ granted: mockPhone.granted, canAskAgain: false }),
  setNotificationChannelAsync: async () => null,
  getAllScheduledNotificationsAsync: async () => [...mockPhone.planned],
  scheduleNotificationAsync: async (item: Planned) => void mockPhone.planned.push(item),
  cancelScheduledNotificationAsync: async (id: string) =>
    void (mockPhone.planned = mockPhone.planned.filter(({ identifier }) => identifier !== id)),
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: (name: string) =>
    name === 'ExpoNotificationScheduler'
      ? {}
      : jest.requireActual('expo').requireOptionalNativeModule(name),
}));

const mockFiles: { name: string; bytes: Uint8Array }[] = [];
const mockPick = jest.fn();
jest.mock('expo-file-system', () => ({
  Directory: { pickDirectoryAsync: () => mockPick() },
}));

const today = localToday();
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
async function open(path: Href) {
  await renderApp();
  await seen('Breakfast');
  await act(async () => router.push(path));
}

beforeEach(async () => {
  await forgetUser('user-1');
  await SecureStore.deleteItemAsync('easyfit.reminders.user-1');
  Object.assign(mockPhone, { granted: true, planned: [] });
  mockFiles.length = 0;
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
});

describe('which reminders come (FR-6.9)', () => {
  const all = Object.fromEntries(
    Object.entries(DEFAULT_REMINDERS).map(([key, value]) => [
      key,
      typeof value === 'number' ? value : { ...value, on: true },
    ]),
  ) as ReminderSettings;
  const MONDAY = '2027-01-04';
  const start = { date: MONDAY, time: 0, checkedIn: false, workoutDays: [1, 3] };
  const kindsOn = (date: string, settings = all, day = start) =>
    remindersFor(settings, day)
      .filter((reminder) => reminder.date === date)
      .map(({ kind }) => kind);

  it('T6-6: never more than 3 a day, the most important ones', () => {
    expect(kindsOn(MONDAY)).toEqual(['workout', 'checkIn', 'summary']);
    expect(kindsOn(addDays(MONDAY, 1))).toEqual(['checkIn', 'lunch', 'dinner']);
    expect(kindsOn(addDays(MONDAY, 2))).toEqual(['workout', 'checkIn', 'lunch']);
  });

  it('T6-6: none in quiet hours, and another one may take its place', () => {
    const late = { ...all, checkIn: { on: true, time: 23 * 60 } };
    expect(kindsOn(MONDAY, late)).toEqual(['workout', 'summary', 'lunch']);
  });

  it('quiet hours can pass midnight or not', () => {
    const at = (time: number, quietFrom: number, quietUntil: number) =>
      isQuiet(time * 60, { ...all, quietFrom: quietFrom * 60, quietUntil: quietUntil * 60 });
    expect([21, 22, 3, 7].map((time) => at(time, 22, 7))).toEqual([false, true, true, false]);
    expect([12, 13, 15].map((time) => at(time, 13, 15))).toEqual([false, true, false]);
    expect(at(13, 13, 13)).toBe(false);
  });

  it('leaves out what is over or done today, and stops after two weeks', () => {
    const evening = { ...start, time: 15 * 60, checkedIn: true };
    expect(kindsOn(MONDAY, all, evening)).toEqual([]);
    expect(kindsOn(addDays(MONDAY, 1), all, evening)).toContain('checkIn');
    expect(kindsOn(addDays(MONDAY, DAYS_AHEAD))).toEqual([]);
  });

  it('is off until the user turns it on', () => {
    expect(remindersFor(DEFAULT_REMINDERS, start)).toEqual([]);
  });
});

describe('the Reminders screen', () => {
  it('FR-6.8: turns one on, changes its time and turns it off', async () => {
    await open('/profile/reminders');
    await waitFor(() => screen.getByLabelText('Daily check-in'));
    expect(mockPhone.planned).toEqual([]);
    await fireEvent(screen.getByLabelText('Daily check-in'), 'valueChange', true);
    const tomorrow = `reminder-${addDays(today, 1)}-checkIn`;
    await waitFor(() => expect(mockPhone.planned.map((p) => p.identifier)).toContain(tomorrow));
    // T6-7: nothing about health in the text.
    expect(mockPhone.planned[0]?.content).toEqual({ title: 'Time for your check-in' });

    await seen('8:00 PM');
    await press('Time: more');
    await seen('8:30 PM');
    await waitFor(async () =>
      expect(await SecureStore.getItemAsync('easyfit.reminders.user-1')).toContain('1230'),
    );
    await fireEvent(screen.getByLabelText('Daily check-in'), 'valueChange', false);
    await waitFor(() => expect(mockPhone.planned).toEqual([]));
  });

  it('says it when the time is in quiet hours', async () => {
    await SecureStore.setItemAsync(
      'easyfit.reminders.user-1',
      JSON.stringify({ ...DEFAULT_REMINDERS, checkIn: { on: true, time: 23 * 60 } }),
    );
    await open('/profile/reminders');
    await seen(/in your quiet hours, so it won't come/);
    expect(mockPhone.planned).toEqual([]);
  });

  it('explains what to do when the phone does not allow it', async () => {
    mockPhone.granted = false;
    await open('/profile/reminders');
    await waitFor(() => screen.getByLabelText('Log lunch'));
    await fireEvent(screen.getByLabelText('Log lunch'), 'valueChange', true);
    await seen(/does not allow EasyFit to show notifications/);
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Log lunch')).toHaveProp('value', false);
  });

  it('has no check-in reminder for today after the check-in', async () => {
    api.day.mockImplementation(async (date: string) => ({ ...dayWith(date), checkedIn: true }));
    await SecureStore.setItemAsync(
      'easyfit.reminders.user-1',
      JSON.stringify({
        ...DEFAULT_REMINDERS,
        ...{ checkIn: { on: true, time: 1439 }, quietFrom: 0, quietUntil: 0 },
      }),
    );
    await renderApp();
    await seen('Breakfast');
    await waitFor(() => expect(mockPhone.planned).toHaveLength(DAYS_AHEAD - 1));
  });
});

describe('export (FR-6.13)', () => {
  it('makes CSV that a spreadsheet reads', () => {
    const rows = [
      { name: 'Roti, "big"', kcal: 120 },
      { name: 'چائے', extra: { a: 1 }, kcal: null },
    ];
    expect(toCsv(rows)).toBe('\uFEFFname,kcal,extra\r\n"Roti, ""big""",120,\r\nچائے,,"{""a"":1}"');
  });

  it('has everything as JSON, and a CSV for each table with rows', () => {
    const tables = { profiles: [{ display_name: 'Sara' }], foods: [] };
    const files = unzipSync(exportZip(tables));
    expect(Object.keys(files)).toEqual(['easyfit.json', 'profiles.csv']);
    expect(JSON.parse(strFromU8(files['easyfit.json'] ?? new Uint8Array()))).toEqual(tables);
  });

  it('saves the file in the folder the user chooses, or nothing', async () => {
    api.exportData.mockResolvedValue({ tables: { profiles: [{ display_name: 'Sara' }] } });
    mockPick.mockRejectedValueOnce(new Error('cancelled'));
    await open('/profile/export-data');
    await press('Choose a folder');
    await waitFor(() => expect(mockPick).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/^Saved/)).toBeNull();
    mockPick.mockResolvedValue({
      name: 'Documents',
      createFile: (name: string) => ({
        write: async (bytes: Uint8Array) => void mockFiles.push({ name, bytes }),
      }),
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose a folder' })).toBeEnabled(),
    );
    await press('Choose a folder');
    await seen('Saved in the folder you chose.');
    expect(mockFiles.map(({ name }) => name)).toEqual([`easyfit-${today}.zip`]);
  });
});

it('FR-6.16: sends feedback with the version of the app', async () => {
  api.sendFeedback.mockResolvedValue({ done: true });
  await open('/profile/feedback');
  await waitFor(() => screen.getByLabelText('Your message'));
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Your message'), ' Add samosa ');
  await press('Send');
  await seen('Thank you! Your message was sent.');
  expect(api.sendFeedback).toHaveBeenCalledWith({
    message: 'Add samosa',
    appVersion: expect.stringMatching(/^\d+\.\d+\.\d+$/),
  });
});

describe('the version check (FR-6.17)', () => {
  it('T6-12: asks to update when the app is too old', async () => {
    api.config.mockResolvedValue({ minimumVersion: '99.0.0', maintenance: false });
    await renderApp();
    await seen('Please update EasyFit');
  });

  it('says it when the team is working on the backend', async () => {
    api.config.mockResolvedValue({ minimumVersion: '0.0.1', maintenance: true });
    await renderApp();
    await seen(/We are working on EasyFit right now/);
    expect(screen.queryByText('Please update EasyFit')).toBeNull();
  });

  it('works as always when the answer does not come', async () => {
    api.config.mockRejectedValue(new Error('offline'));
    await renderApp();
    await seen('Breakfast');
    expect(screen.queryByText('Please update EasyFit')).toBeNull();
  });
});

it('weekdays start on Monday, as the summary reminder expects', () => {
  expect(weekdayOf('2027-01-04')).toBe(1);
});

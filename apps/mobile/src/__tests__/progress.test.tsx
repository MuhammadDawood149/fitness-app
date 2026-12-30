// Progress and the daily check-in (Phase 3 SRS).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { addDays, mondayOf } from '@easyfit/shared';
import { forgetUser, readChanges } from '@/food/phone-copy';
import { RETRY_MS } from '@/food/offline';
import { localToday } from '@/lib/dates';
import { api, ApiError, completedMe, dayWith } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));

// Remembers what is saved, unlike Expo's own stand-in.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  const set = (key: string, value: string) => Promise.resolve(void store.set(key, value));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    getItemAsync: (key: string) => Promise.resolve(store.get(key) ?? null),
    setItemAsync: set,
    deleteItemAsync: (key: string) => Promise.resolve(void store.delete(key)),
  };
});

const USER = 'user-1';
const today = localToday();
const ago = (days: number) => addDays(today, -days);

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const tick = (name: string) => fireEvent.press(screen.getByRole('checkbox', { name }));
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const offline = () => Promise.reject(new ApiError(0, 'NETWORK', 'offline'));

/** Opens the app, and then a screen: the app itself always starts on Home. */
async function open(path: Href) {
  const app = await renderApp();
  await seen('Breakfast');
  await act(async () => router.push(path));
  await at(String(path));
  return app;
}

const usualDay = {
  ...{ energy: 4, sleepHours: 7.5, sleepQuality: 3, mood: 5 },
  ...{ note: null, symptoms: [], pains: [] },
};
const knee = (level: number) => ({
  ...{ bodyPart: 'knee', side: 'left', level, duringWorkout: false, sessionId: null },
});
const meWith = (profile: object) => {
  const me = completedMe();
  return { ...me, profile: { ...me.profile, ...profile } };
};

beforeEach(async () => {
  await forgetUser(USER);
  await SecureStore.deleteItemAsync('easyfit.no-check-in');
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
});

describe('check-in', () => {
  it('T3-5: a usual day takes 5 taps from Home', async () => {
    await renderApp();
    await seen('How are you today?');
    await press('Check in');
    await waitFor(() => screen.getByText('Energy'));
    await choose('Energy: Good');
    await choose('Sleep quality: OK');
    await choose('Mood: Very good');
    await press('Nothing unusual');

    await at('/home');
    expect(api.saveCheckIn).toHaveBeenCalledWith(today, usualDay);
    await waitFor(() => expect(screen.queryByText('How are you today?')).toBeNull());
  });

  it('records digestion, pain and a note', async () => {
    await open('/check-in');
    await waitFor(() => screen.getByText('Energy'));
    expect(button('Nothing unusual')).toBeDisabled();
    await choose('Energy: Good');
    await choose('Sleep quality: OK');
    await choose('Mood: Very good');
    await press('Sleep: less');
    await tick('Bloating');
    await choose('Moderate');
    await tick('Knee');
    await choose('Left');
    await press('How strong: more');
    await tick('It started during a workout');
    await fireEvent.changeText(screen.getByLabelText('Note'), ' Slept late ');
    await press('Save');
    await waitFor(() =>
      expect(api.saveCheckIn).toHaveBeenCalledWith(today, {
        ...usualDay,
        sleepHours: 7,
        note: 'Slept late',
        symptoms: [{ symptom: 'bloating', severity: 'moderate' }],
        pains: [{ ...knee(4), duringWorkout: true }],
      }),
    );
  });

  it('T3-6: suggests a doctor when the same pain comes back, also without internet', async () => {
    api.checkIns.mockResolvedValue({
      checkIns: [1, 2].map((days) => ({ date: ago(days), ...usualDay, pains: [knee(3)] })),
    });
    api.saveCheckIn.mockImplementation(offline);
    await open('/check-in');
    await waitFor(() => screen.getByText('Energy'));
    await choose('Energy: Good');
    await choose('Sleep quality: OK');
    await choose('Mood: Very good');
    await tick('Knee');
    await press('Save');
    await seen(/show it to a doctor or physiotherapist/);
  });

  it('FR-3.12: opens an earlier day with its answers', async () => {
    api.checkIns.mockResolvedValue({ checkIns: [{ date: ago(1), ...usualDay, note: 'Tired' }] });
    await open('/check-in');
    await waitFor(() => screen.getByText('Energy'));
    await choose(screen.getByText(/^Yesterday/).props.children);
    expect(screen.getByLabelText('Note')).toHaveProp('value', 'Tired');
    await choose('Energy: Low');
    await press('Save');
    await waitFor(() =>
      expect(api.saveCheckIn).toHaveBeenCalledWith(ago(1), {
        ...usualDay,
        note: 'Tired',
        energy: 2,
      }),
    );
  });

  it('FR-3.13: "Not today" hides the card until tomorrow', async () => {
    const first = await renderApp();
    await seen('How are you today?');
    await press('Not today');
    expect(screen.queryByText('How are you today?')).toBeNull();
    await first.unmount();
    await renderApp();
    await seen('Water');
    expect(screen.queryByText('How are you today?')).toBeNull();
  });
});

describe('without internet (NFR-3.3)', () => {
  it('T3-8: keeps a check-in on the phone and sends it once', async () => {
    api.saveCheckIn.mockImplementation(offline);
    const first = await open('/check-in');
    await waitFor(() => screen.getByText('Energy'));
    await choose('Energy: Good');
    await choose('Sleep quality: OK');
    await choose('Mood: Very good');
    await press('Nothing unusual');
    await at('/home');
    await waitFor(async () => expect(await readChanges(USER)).toHaveLength(1));
    await first.unmount();

    api.saveCheckIn.mockClear();
    api.saveCheckIn.mockImplementation((date, body) =>
      Promise.resolve({ checkIn: { date, ...body }, seeDoctor: false }),
    );
    await renderApp();
    await waitFor(() => expect(api.saveCheckIn).toHaveBeenCalledWith(today, usualDay));
    await waitFor(async () => expect(await readChanges(USER)).toEqual([]));
    await wait(2 * RETRY_MS);
    expect(api.saveCheckIn).toHaveBeenCalledTimes(1);
  });

  it('P3-D-3: says so when a check-in came too late', async () => {
    api.saveCheckIn.mockRejectedValue(new ApiError(422, 'CHECK_IN_TOO_OLD', 'too old'));
    await open('/check-in');
    await waitFor(() => screen.getByText('Energy'));
    await choose('Energy: Good');
    await choose('Sleep quality: OK');
    await choose('Mood: Very good');
    await press('Nothing unusual');
    await seen(/Check-ins can only be sent for the last 7 days/);
    await press('OK');
    expect(screen.queryByText(/Check-ins can only be sent/)).toBeNull();
    expect(await readChanges(USER)).toEqual([]);
  });
});

describe('water', () => {
  it('adds a glass at once, and changes the goal', async () => {
    api.day.mockImplementation((date: string) =>
      Promise.resolve({ ...dayWith(date), water: { glasses: 2, goalGlasses: 8 } }),
    );
    await renderApp();
    await seen('2 of 8 glasses');
    await press('Add a glass (250 ml)');
    await press('Add a glass (250 ml)');
    await seen('4 of 8 glasses');
    await waitFor(() =>
      expect(api.saveWater).toHaveBeenLastCalledWith(today, { glasses: 4, goalGlasses: 8 }),
    );
    await press(/^Water/);
    await press('Glasses a day: more');
    await seen('4 of 9 glasses');
  });
});

describe('weight', () => {
  const weights = [
    { date: ago(10), weightKg: 80 },
    { date: today, weightKg: 77 },
  ];

  it('FR-3.1: 2 taps from Home save the weight; the own target is kept (P3-D-1)', async () => {
    api.weights.mockResolvedValue({ weights });
    api.saveWeight.mockResolvedValue({ needsConfirm: false });
    await renderApp();
    // The trend: 80 + 0.1 × (77 − 80).
    await seen('79.7 kg');
    await seen('0.3 kg less this week');
    await press('Weigh in');
    await at('/weigh-in');
    await press('Weight: less');
    await press('Save weight');
    await at('/home');
    await waitFor(() => expect(api.saveWeight).toHaveBeenCalledWith(76.9, false, today));
  });

  it('slides the ruler', async () => {
    api.weights.mockResolvedValue({ weights });
    await open('/weigh-in');
    await seen('77');
    const ruler = screen.getByTestId('ruler');
    await fireEvent(ruler, 'responderGrant', { nativeEvent: { pageX: 200 } });
    await fireEvent(ruler, 'responderMove', { nativeEvent: { pageX: 130 } });
    await seen('78');
  });

  it('asks before replacing a target that is no longer safe', async () => {
    api.saveWeight.mockRejectedValueOnce(
      new ApiError(409, 'CUSTOM_TARGET_MUST_BE_REPLACED', 'too low'),
    );
    api.saveWeight.mockResolvedValue({ needsConfirm: false });
    await open('/weigh-in');
    await waitFor(() => button('Save weight'));
    await press('Save weight');
    await seen(/Your own calorie target is too low for it/);
    await press('Use the calculated target');
    await waitFor(() =>
      expect(api.saveWeight).toHaveBeenLastCalledWith(expect.any(Number), true, today),
    );
    await waitFor(() => expect(screen.queryByText(/calorie target is too low/)).toBeNull());
  });

  it('T3-11: Home can show only the direction, or nothing', async () => {
    api.weights.mockResolvedValue({ weights });
    api.me.mockResolvedValue(meWith({ weightDisplay: 'trend' }));
    const first = await renderApp();
    await seen('Your trend is going down');
    expect(screen.queryByText(/\d kg/)).toBeNull();
    await first.unmount();

    api.me.mockResolvedValue(meWith({ weightDisplay: 'hidden' }));
    await renderApp();
    await waitFor(() => button('Weigh in'));
    expect(screen.queryByText(/trend|\d kg/)).toBeNull();
  });

  it('T3-2: no weekly change after 4 days of weights', async () => {
    api.weights.mockResolvedValue({
      weights: [3, 2, 1, 0].map((days) => ({ date: ago(days), weightKg: 80 })),
    });
    await open('/progress');
    await seen('Log a few more weigh-ins to see your trend');
  });

  it('FR-3.2, NFR-3.9: the chart says in words what it shows', async () => {
    api.weights.mockResolvedValue({ weights: [{ date: ago(60), weightKg: 82 }, ...weights] });
    api.me.mockResolvedValue(meWith({ targetWeightKg: 75 }));
    await open('/progress');
    await waitFor(() => screen.getByRole('image', { name: /, 2 weigh-ins\. The trend goes from/ }));
    await choose('All');
    screen.getByRole('image', { name: /, 3 weigh-ins\. The trend goes from 82 kg to/ });
    await seen('Target: 75 kg');
    await seen('6.3 kg to go');
  });

  it('FR-3.4: changes what Home shows', async () => {
    api.updateProfile.mockResolvedValue({ needsConfirm: false });
    await open('/progress');
    await waitFor(() => screen.getByText('Weight on the Food screen'));
    await choose('Hide it');
    await waitFor(() =>
      expect(api.updateProfile).toHaveBeenCalledWith({ weightDisplay: 'hidden' }),
    );
  });
});

it('FR-3.16: shows streaks without unkind words', async () => {
  api.streaks.mockResolvedValue({
    food: { current: 6, longest: 14 },
    checkIn: { current: 0, longest: 1 },
  });
  await open('/progress');
  await seen('6 days');
  await seen('Longest: 14 days');
  await seen('New streak starts today');
  await seen('Longest: 1 day');
});

describe('measurements', () => {
  const none = { waist: null, hips: null, chest: null, neck: null, arm: null, thigh: null };

  it('T3-12: 32 inches are saved as 81.3 cm and shown as 32.0 in', async () => {
    api.me.mockResolvedValue(meWith({ unitSystem: 'imperial' }));
    await open('/measurements');
    await seen('You have no measurements yet.');
    await press('Measure');
    await at('/measure');
    const waist = screen.getByLabelText('Waist (inches)');
    await fireEvent.changeText(waist, '320');
    await press('Save measurements');
    await seen('Enter a number from 3.9 in to 98.4 in.');
    await fireEvent.changeText(waist, '32');
    api.measurements.mockResolvedValue({
      measurements: [{ ...none, date: today, waist: 81.3 }],
    });
    await press('Save measurements');
    await at('/measurements');
    expect(api.saveMeasurement).toHaveBeenCalledWith({ ...none, date: today, waist: 81.3 });
    await seen('32.0 in');
  });

  it('FR-3.6: shows the change, and a chart after a tap', async () => {
    api.measurements.mockResolvedValue({
      measurements: [
        { ...none, date: today, waist: 80, neck: 36 },
        { ...none, date: ago(30), waist: 82 },
      ],
    });
    await open('/measurements');
    await seen('2 cm less');
    await seen('First time');
    await press(/^Waist/);
    screen.getByRole('image', { name: /^Waist: 82 cm on .*, 80 cm on/ });
  });
});

describe('weekly summary', () => {
  const lastWeek = addDays(mondayOf(today), -7);
  const before = addDays(lastWeek, -7);
  const summary = {
    ...{ week: lastWeek, daysLogged: 5, averageKcal: 1800, averageTargetKcal: 1850 },
    ...{ averageProteinG: 104, workoutsDone: 2, workoutsPlanned: 3, weightChangeKg: -0.3 },
    ...{ checkIns: 4, averageEnergy: 3.8, averageSleepHours: 7.3, commonSymptom: 'acidity' },
  };

  it('T3-3, T3-13, T3-14: shows last week, and an earlier one after a tap', async () => {
    api.weeks.mockResolvedValue({ weeks: [lastWeek, before] });
    api.weekSummary.mockImplementation((week: string) =>
      Promise.resolve({ summary: { ...summary, week, daysLogged: week === before ? 3 : 5 } }),
    );
    await open('/weekly-summary');
    await seen('5 of 7');
    for (const text of ['1,800 kcal', '104 g', '2 of 3', '0.3 kg less', 'Good', '7.3 h'])
      await seen(text);
    await seen('Acidity or heartburn');
    await press('Week');
    await seen('3 of 7');
  });

  it('says so when there is no past week yet', async () => {
    await open('/weekly-summary');
    await seen('Your first summary comes after your first week.');
  });
});

it('has a Body tab', async () => {
  await renderApp();
  await seen('Breakfast');
  await fireEvent.press(screen.getByRole('tab', { name: 'Body' }));
  await at('/progress');
});

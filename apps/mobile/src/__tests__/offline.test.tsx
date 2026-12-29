// The food diary without internet (NFR-1.4, NFR-1.5; test case T-12 of the Phase 1 SRS).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addDays } from '@easyfit/shared';
import { forgetUser, putWaiting, readSaved, readWaiting, save } from '@/food/phone-copy';
import { RETRY_MS } from '@/food/offline';
import { localToday } from '@/lib/dates';
import { api, ApiError, biryani, dayWith, entryOf } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));

const USER = 'user-1';
const today = localToday();
const yesterday = addDays(today, -1);
const FOOD_ID = '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b12';
const CUP_ID = '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b13';
const food = {
  ...biryani,
  id: FOOD_ID,
  servings: [{ id: CUP_ID, name: '1 cup', grams: 180, isDefault: true }],
};
const recent = { recent: [{ food, servingId: CUP_ID, quantity: 1, grams: 180 }] };
const ID = '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b11';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

const offline = () => Promise.reject(new ApiError(0, 'NETWORK', 'offline'));
function goOffline() {
  for (const call of [api.day, api.recentFoods, api.favourites, api.addEntry, api.food])
    call.mockImplementation(offline);
}
function goOnline() {
  api.day.mockImplementation((date: string) => Promise.resolve(dayWith(date)));
  api.addEntry.mockImplementation(({ id, date, meal }) =>
    Promise.resolve({
      entry: entryOf({ id, date, meal, foodId: FOOD_ID, servingName: '1 cup', grams: 180 }),
    }),
  );
}
const waitingItem = (changes = {}) => ({
  body: {
    today,
    id: ID,
    date: today,
    meal: 'lunch' as const,
    foodId: FOOD_ID,
    amount: { servingId: CUP_ID, quantity: 2 },
    ...changes,
  },
  food,
  refused: false,
});

beforeEach(async () => {
  await forgetUser(USER);
  await forgetUser('someone-else');
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
});

describe('reading', () => {
  it('T-12: shows yesterday from the phone, although it was never opened before', async () => {
    api.day.mockImplementation((date: string) =>
      Promise.resolve(dayWith(date, date === yesterday ? [entryOf({ date })] : [])),
    );
    const online = await renderApp();
    await seen('Breakfast');
    // The 7 days before today are fetched once.
    await waitFor(() => expect(api.day).toHaveBeenCalledTimes(8));
    await wait(50);
    const days = (await readSaved(USER, today)).filter(({ queryKey }) => queryKey[0] === 'day');
    expect(days).toHaveLength(8);
    await online.unmount();

    goOffline();
    await renderApp();
    await seen("You're offline. This is what's saved on your phone.");
    await press('Previous day');
    await seen('Chicken biryani');
  });

  it('shows the saved day before the backend answers (NFR-1.2)', async () => {
    await save(USER, `day:${today}`, dayWith(today, [entryOf({ date: today })]));
    api.day.mockReturnValue(new Promise(() => undefined));
    await renderApp();
    await seen('Chicken biryani');
    expect(screen.queryByText(/You're offline/)).toBeNull();
  });

  it('starts a new day empty, and looks for the internet again by itself', async () => {
    goOffline();
    await renderApp();
    await seen(/You're offline/);
    expect(screen.getByText('Breakfast')).toBeOnTheScreen();
    api.day.mockResolvedValue(dayWith(today, [entryOf({ date: today })]));
    await wait(RETRY_MS + 100);
    await seen('Chicken biryani');
    expect(screen.queryByText(/You're offline/)).toBeNull();
  });

  it('deletes copies older than 7 days, and all of them on sign-out', async () => {
    const old = addDays(today, -8);
    await save(USER, `day:${old}`, dayWith(old));
    await save(USER, `day:${yesterday}`, dayWith(yesterday));
    await putWaiting('someone-else', waitingItem());
    expect(await readSaved(USER, today)).toHaveLength(1);

    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await renderApp();
    await at('/welcome');
    await wait(50);
    expect(await readSaved(USER, today)).toHaveLength(0);
    // Not sent yet, so it is kept for when they sign in again.
    expect(await readWaiting('someone-else')).toHaveLength(1);
  });
});

describe('adding', () => {
  it('keeps a food on the phone and sends it once when the internet is back', async () => {
    await save(USER, 'recent', recent);
    goOffline();
    await renderApp();
    await seen(/You're offline/);
    await press('Add food to Lunch');
    await seen('1 cup · 288 kcal');
    await press('Add Chicken biryani, 1 cup');
    await seen('Added: Chicken biryani');
    await press('Done');
    await seen('Waiting for internet');
    expect(await readWaiting(USER)).toHaveLength(1);
    const id = api.addEntry.mock.calls[0]?.[0].id;

    api.addEntry.mockClear();
    goOnline();
    await wait(RETRY_MS + 100);
    await waitFor(() => expect(screen.queryByText('Waiting for internet')).toBeNull());
    expect(api.addEntry).toHaveBeenCalledTimes(1);
    expect(api.addEntry.mock.calls[0]?.[0]).toMatchObject({ id, date: today, meal: 'lunch' });
    expect(await readWaiting(USER)).toHaveLength(0);
    expect(screen.getAllByText('Chicken biryani')).toHaveLength(1);
  });

  it('still has the food after the app was closed', async () => {
    await putWaiting(USER, waitingItem());
    goOffline();
    await renderApp();
    await seen('Waiting for internet');
    expect(screen.getByText('2 × 1 cup')).toBeOnTheScreen();
    expect(screen.getAllByText('576 kcal')).toHaveLength(3); // eaten, Lunch and the entry
  });

  it('never sends the foods of another user', async () => {
    await putWaiting('someone-else', waitingItem());
    goOnline();
    await renderApp();
    await seen('Breakfast');
    await wait(RETRY_MS + 100);
    expect(api.addEntry).not.toHaveBeenCalled();
  });

  it('says so when the backend refuses a food, and carries on with the next', async () => {
    const second = '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b99';
    await putWaiting(USER, waitingItem());
    await putWaiting(USER, waitingItem({ id: second }));
    goOnline();
    api.addEntry.mockRejectedValueOnce(new ApiError(404, 'FOOD_NOT_FOUND', 'gone'));
    await renderApp();
    await seen(/Chicken biryani \(.+\) couldn't be saved/);
    await waitFor(() => expect(api.addEntry).toHaveBeenCalledTimes(2));
    await press('OK');
    await waitFor(() => expect(screen.queryByText(/couldn't be saved/)).toBeNull());
    expect(await readWaiting(USER)).toHaveLength(0);
  });

  it('keeps the food when the backend has a problem', async () => {
    await putWaiting(USER, waitingItem());
    goOnline();
    api.addEntry.mockRejectedValue(new ApiError(500, 'INTERNAL', 'oops'));
    await renderApp();
    await seen('Waiting for internet');
    await waitFor(() => expect(api.addEntry).toHaveBeenCalled());
    expect(await readWaiting(USER)).toMatchObject([{ refused: false }]);
  });
});

describe('searching on the phone (NFR-1.1, P1-D-38)', () => {
  const list = { version: 'v1', foods: [{ ...food, aliases: ['biryani'] }] };
  const search = async (text: string) => {
    await press('Add food to Lunch');
    await fireEvent.changeText(await screen.findByLabelText('Search foods'), text);
  };

  it('finds foods at once, without asking the backend', async () => {
    api.systemFoods.mockResolvedValue(list);
    await renderApp();
    await seen('Breakfast');
    await wait(50);
    await search('bryani');
    // No waiting here: the result is there with the last letter.
    expect(screen.getByText('1 cup · 288 kcal')).toBeOnTheScreen();
    await wait(1000);
    expect(api.searchFoods).not.toHaveBeenCalled();
  });

  it("puts the user's own foods first, and says when there is nothing (FR-1.9, FR-1.10)", async () => {
    api.systemFoods.mockResolvedValue(list);
    const own = { ...food, id: CUP_ID, name: "Nani's biryani", isCustom: true };
    api.myFoods.mockResolvedValue({ foods: [own] });
    await renderApp();
    await seen('Breakfast');
    await wait(50);
    await search('biryani');
    await seen("Nani's biryani");
    const names = screen.getAllByText(/biryani$/).map((node) => node.props.children);
    expect(names).toEqual(["Nani's biryani", 'Chicken biryani']);
    await fireEvent.changeText(screen.getByLabelText('Search foods'), 'xyzfood');
    await seen('No food found for "xyzfood".');
  });

  it('works without internet after the app was closed', async () => {
    await save(USER, 'system', { ...list, checkedAt: Date.now() });
    goOffline();
    api.systemFoods.mockImplementation(offline);
    api.myFoods.mockImplementation(offline);
    await renderApp();
    await seen(/You're offline/);
    await search('biryani');
    await seen('1 cup · 288 kcal');
    await press('Add Chicken biryani, 1 cup');
    await seen('Added: Chicken biryani');
    expect(await readWaiting(USER)).toHaveLength(1);
  });

  it('asks for the list again only after a day, and keeps the old one if nothing changed', async () => {
    await save(USER, 'system', { ...list, checkedAt: Date.now() });
    const first = await renderApp();
    await seen('Breakfast');
    await wait(50);
    expect(api.systemFoods).not.toHaveBeenCalled();
    await first.unmount();

    await save(USER, 'system', { ...list, checkedAt: Date.now() - 25 * 60 * 60 * 1000 });
    api.systemFoods.mockResolvedValue({ version: 'v1', foods: null });
    await renderApp();
    await seen('Breakfast');
    await wait(50);
    expect(api.systemFoods.mock.calls).toEqual([['v1']]);
    await search('biryani');
    await seen('1 cup · 288 kcal');
  });
});

describe('changing a food that is not sent yet', () => {
  beforeEach(async () => {
    await putWaiting(USER, waitingItem());
    goOffline();
    await renderApp();
    await seen('Waiting for internet');
    await press('Chicken biryani');
    await waitFor(() => screen.getByRole('button', { name: 'Save changes' }));
  });

  it('changes it on the phone', async () => {
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    await press('More');
    await press('Save changes');
    await seen('2.25 × 1 cup');
    expect(await readWaiting(USER)).toMatchObject([
      { body: { id: ID, meal: 'dinner', amount: { quantity: 2.25 } } },
    ]);
    expect(api.updateEntry).not.toHaveBeenCalled();
  });

  it('deletes it on the phone, with Undo', async () => {
    await press('Delete entry');
    await seen('Chicken biryani removed');
    expect(await readWaiting(USER)).toHaveLength(0);
    await press('Undo');
    await seen('Waiting for internet');
    expect(await readWaiting(USER)).toHaveLength(1);
    expect(api.deleteEntry).not.toHaveBeenCalled();
  });
});

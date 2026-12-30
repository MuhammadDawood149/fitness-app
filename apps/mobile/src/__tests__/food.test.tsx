// The food diary: Home's day view, adding, searching, editing, Undo, custom foods and copying
// (FR-1.7 to FR-1.30; test cases T-3, T-6, T-8 to T-11 and T-14 of the Phase 1 SRS).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addDays } from '@easyfit/shared';
import { localToday } from '@/lib/dates';
import { formatDate } from '@/lib/format';
import { api, ApiError, biryani, dayWith, entryOf } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

const today = localToday();
const yesterday = addDays(today, -1);
const PLATE_ID = '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b11';
const custom = {
  ...biryani,
  id: 'shake',
  name: 'Protein shake',
  isCustom: true,
  isEstimate: false,
  servings: biryani.servings.map((s, i) => (i === 0 ? { ...s, id: PLATE_ID } : s)),
};

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
const seenTimes = (text: string, times: number) =>
  waitFor(() => expect(screen.getAllByText(text)).toHaveLength(times));
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
/** Lets time pass; the router's test tools freeze the clock. */
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

async function openHome() {
  await renderApp();
  await at('/home');
  await seen('Breakfast');
}

async function openAdd(meal = 'Lunch') {
  await openHome();
  await press(`Add food to ${meal}`);
  await at('/add-food');
}

beforeEach(() => {
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  api.addEntry.mockImplementation(({ id, date, meal }) =>
    Promise.resolve({ entry: entryOf({ id, date, meal }) }),
  );
});

describe('Home', () => {
  it('shows eaten, target and left, the macros, and each meal (FR-1.23 to FR-1.25)', async () => {
    api.day.mockResolvedValue(
      dayWith(today, [entryOf(), entryOf({ id: 'entry-2', meal: 'snacks', grams: 33 })]),
    );
    await openHome();
    expect(screen.getByText('533 kcal')).toBeOnTheScreen(); // eaten
    expect(screen.getByText('1,800 kcal')).toBeOnTheScreen(); // target
    expect(screen.getByText('1,267')).toBeOnTheScreen();
    expect(screen.getByText('kcal left')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein: 26.6 of 112 grams')).toBeOnTheScreen();
    expect(screen.getAllByText('480 kcal')).toHaveLength(2); // the entry and Lunch
    expect(screen.getAllByText('Chicken biryani')).toHaveLength(2);
  });

  it('T-8: says how much is over, without warning words (FR-1.26)', async () => {
    api.day.mockResolvedValue(dayWith(today, [entryOf({ kcal: 2100 })]));
    await openHome();
    expect(screen.getByText('300')).toBeOnTheScreen();
    expect(screen.getByText('kcal over')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('T-10: goes to yesterday and tomorrow, but not further (FR-1.29, FR-1.30)', async () => {
    await openHome();
    await press('Previous day');
    await seen(/^Yesterday/);
    expect(api.day).toHaveBeenLastCalledWith(yesterday);
    await press('Next day');
    await press('Next day');
    await seen(/^Tomorrow/);
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled();
  });

  it('jumps to any date with the calendar', async () => {
    await openHome();
    await press(/^Today,/);
    await press('Previous month');
    const firstOfLastMonth = `${addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)}-01`;
    await press(formatDate(firstOfLastMonth));
    await waitFor(() => expect(api.day).toHaveBeenLastCalledWith(firstOfLastMonth));
    expect(screen.queryByText('Previous month')).toBeNull();
  });

  it('uses the target of that day for a past day', async () => {
    api.day.mockImplementation((date: string) =>
      Promise.resolve({
        ...dayWith(date),
        target: { kcal: 1500, proteinG: 1, carbsG: 1, fatG: 1 },
      }),
    );
    await openHome();
    expect(screen.getByText('1,800 kcal')).toBeOnTheScreen();
    await press('Previous day');
    await seen('1,500 kcal');
  });

  it('offers "Try again" when the day cannot be loaded', async () => {
    api.day.mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'offline'));
    await renderApp();
    await seen(/Can't reach EasyFit/);
    await press('Try again');
    await seen('Breakfast');
  });
});

describe('Add food', () => {
  it('T-11, T-14: logs a recent food with last time’s amount in 2 taps, and stays', async () => {
    api.recentFoods.mockResolvedValue({
      recent: [{ food: biryani, servingId: 'plate', quantity: 1.5, grams: 450 }],
    });
    await openAdd(); // tap 1
    await seen('1.5 × 1 plate · 720 kcal');
    await press('Add Chicken biryani, 1.5 × 1 plate'); // tap 2
    await seen('Added: Chicken biryani');

    expect(api.addEntry).toHaveBeenCalledWith({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      date: today,
      meal: 'lunch',
      foodId: 'biryani',
      amount: { servingId: 'plate', quantity: 1.5 },
    });
    expect(screen).toHavePathname('/add-food'); // FR-1.15
    await press('Done');
    await at('/home');
    await seenTimes('480 kcal', 3); // eaten, Lunch and the entry
    expect(api.day).toHaveBeenCalledTimes(1); // Home was updated without asking again
  });

  it('sends the same id again when the answer got lost (P1-D-12)', async () => {
    api.recentFoods.mockResolvedValue({
      recent: [{ food: biryani, servingId: 'plate', quantity: 1, grams: 300 }],
    });
    api.addEntry.mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'offline'));
    await openAdd();
    await seen('1 plate · 480 kcal');
    await press('Add Chicken biryani, 1 plate');
    await seen(/Can't reach EasyFit/);
    await press('Add Chicken biryani, 1 plate');
    await seen('Added: Chicken biryani');
    await press('Add Chicken biryani, 1 plate'); // on purpose this time: a second plate
    await waitFor(() => expect(api.addEntry).toHaveBeenCalledTimes(3));

    const ids = api.addEntry.mock.calls.map(([body]) => body.id);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it('searches once the user stops typing, from 2 letters (FR-1.7, P1-D-17)', async () => {
    api.searchFoods.mockResolvedValue({ foods: [biryani] });
    await openAdd();
    await type('Search foods', 'b');
    await wait(500);
    expect(api.searchFoods).not.toHaveBeenCalled();
    await type('Search foods', 'bi');
    await wait(100);
    await type('Search foods', 'biryani');
    await wait(400);
    await seen('1 plate · 480 kcal');
    expect(screen.getByText('Estimated')).toBeOnTheScreen(); // FR-1.4
    expect(api.searchFoods.mock.calls).toEqual([['biryani']]);
  });

  it('T-3: offers to create a food that was not found, with its name filled in', async () => {
    await openAdd();
    await type('Search foods', 'xyzfood');
    await wait(400);
    await seen('No food found for "xyzfood".');
    await press('Create custom food');
    await at('/custom-food');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('xyzfood');
  });

  it('has tabs for favourites and my foods (FR-1.21)', async () => {
    api.myFoods.mockResolvedValue({ foods: [custom] });
    await openAdd();
    await seen(/Foods you log will show here/);
    await fireEvent.press(screen.getByRole('tab', { name: 'Favourites' }));
    await seen(/to find it here/);
    await fireEvent.press(screen.getByRole('tab', { name: 'My foods' }));
    await seen('Protein shake');
  });
});

describe('Food detail', () => {
  async function openBiryani() {
    api.searchFoods.mockResolvedValue({ foods: [biryani] });
    await openAdd('Dinner');
    await type('Search foods', 'biryani');
    await wait(400);
    await seen('Chicken biryani');
    await press('Chicken biryani');
    await at('/food');
  }

  it('shows the numbers for the chosen amount before saving (FR-1.12, FR-1.13)', async () => {
    await openBiryani();
    expect(screen.getByText('480 kcal')).toBeOnTheScreen();
    await press('More');
    expect(screen.getByLabelText('How many?')).toHaveDisplayValue('1.25');
    expect(screen.getByText('600 kcal')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Grams' }));
    expect(screen.getByLabelText('Weight in grams')).toHaveDisplayValue('375');
    await type('Weight in grams', '110');
    expect(screen.getByText('176 kcal')).toBeOnTheScreen();
    expect(screen.getByText('8.8 g')).toBeOnTheScreen();

    await press('Add to Dinner');
    await at('/home');
    expect(api.addEntry).toHaveBeenCalledWith(
      expect.objectContaining({ meal: 'dinner', amount: { grams: 110 } }),
    );
    expect(api.food).not.toHaveBeenCalled(); // the list already had it
  });

  it.each([
    ['0', 'Enter a number from 0.25 to 20, in steps of 0.25.'],
    ['1.1', 'Enter a number from 0.25 to 20, in steps of 0.25.'],
    ['17', 'One entry can weigh up to 5,000 g.'],
  ])('does not accept %s plates', async (quantity, message) => {
    await openBiryani();
    await type('How many?', quantity);
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add to Dinner' })).toBeDisabled();
  });

  it('adds and removes a favourite (FR-1.21)', async () => {
    api.setFavourite.mockResolvedValue({ done: true });
    await openBiryani();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add to favourites' })).toBeEnabled(),
    );
    await press('Add to favourites');
    await waitFor(() => expect(api.setFavourite).toHaveBeenLastCalledWith('biryani', true));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove from favourites' })).toBeEnabled(),
    );
    await press('Remove from favourites');
    await waitFor(() => expect(api.setFavourite).toHaveBeenLastCalledWith('biryani', false));
  });
});

describe('Edit entry', () => {
  async function openEntry(entry = entryOf({ date: today })) {
    api.day.mockResolvedValue(dayWith(today, [entry]));
    await openHome();
    await press(entry.foodName);
    await at('/entry');
    await waitFor(() => screen.getByRole('button', { name: 'Save changes' }));
  }

  it('changes the amount and the meal (FR-1.27)', async () => {
    api.updateEntry.mockResolvedValue({
      entry: entryOf({ date: today, meal: 'dinner', servingName: '1 cup', grams: 180 }),
    });
    await openEntry();
    await fireEvent.press(screen.getByRole('radio', { name: '1 cup' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    await press('Save changes');
    await at('/home');
    expect(api.updateEntry).toHaveBeenCalledWith('entry-1', {
      meal: 'dinner',
      amount: { servingId: 'cup', quantity: 1 },
    });
    await seenTimes('288 kcal', 3); // eaten, Dinner and the entry
  });

  it('keeps the amount of an entry whose food was deleted (FR-1.18)', async () => {
    api.updateEntry.mockResolvedValue({ entry: entryOf({ date: today, meal: 'snacks' }) });
    await openEntry(entryOf({ date: today, foodId: null, servingId: null }));
    expect(screen.getByLabelText('Weight in grams')).toHaveDisplayValue('300');
    await fireEvent.press(screen.getByRole('radio', { name: 'Snacks' }));
    await press('Save changes');
    await at('/home');
    expect(api.updateEntry).toHaveBeenCalledWith('entry-1', { meal: 'snacks' });
  });

  it('T-9: deletes with Undo, which brings the entry back (FR-1.28)', async () => {
    const entry = entryOf({ date: today });
    api.deleteEntry.mockResolvedValue({ done: true });
    api.restoreEntry.mockResolvedValue({ entry });
    await openEntry(entry);
    await press('Delete entry');
    await at('/home');
    await seen('Chicken biryani removed');
    expect(screen.queryByText('480 kcal')).toBeNull();

    await press('Undo');
    await waitFor(() => expect(screen.getAllByText('480 kcal')).toHaveLength(3));
    expect(api.restoreEntry).toHaveBeenCalledWith('entry-1');
    await waitFor(() => expect(screen.queryByText('Chicken biryani removed')).toBeNull());
  });

  it('offers Undo for 5 seconds', async () => {
    api.deleteEntry.mockResolvedValue({ done: true });
    await openEntry();
    await press('Delete entry');
    await seen('Chicken biryani removed');
    await wait(4000);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeOnTheScreen();
    await wait(1500);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});

describe('Custom foods', () => {
  async function fill(kcal: string) {
    await type('Name', 'Protein shake');
    await type('Serving 1', '1 glass');
    await type('Grams', '250');
    await type('Calories (kcal)', kcal);
    await type('Protein (g)', '20');
    await type('Carbs (g)', '20');
    await type('Fat (g)', '10');
  }

  it('T-6: remarks on calories that do not add up, but saves (FR-1.16, FR-1.17)', async () => {
    api.createFood.mockResolvedValue({ food: custom });
    await openAdd();
    await press('Create custom food');
    await at('/custom-food');
    await fill('250');
    expect(screen.queryByText(/add up to about/)).toBeNull();
    await type('Calories (kcal)', '100');
    expect(screen.getByText(/add up to about 250 kcal/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'The first serving' }));
    await press('Save food');

    await at('/food'); // the new food can be logged right away
    expect(api.createFood).toHaveBeenCalledWith({
      name: 'Protein shake',
      per100g: { kcal: 40, proteinG: 8, carbsG: 8, fatG: 4 },
      servings: [{ name: '1 glass', grams: 250, isDefault: true }],
    });
    expect(screen.getByRole('button', { name: 'Add to Lunch' })).toBeOnTheScreen();
  });

  it('says what is missing or impossible, and sends nothing', async () => {
    await openAdd();
    await press('Create custom food');
    await at('/custom-food');
    await press('Save food');
    expect(screen.getByText('Enter a name.')).toBeOnTheScreen();
    expect(screen.getByText('Enter a name and a weight up to 5,000 g.')).toBeOnTheScreen();
    expect(screen.getAllByText('Enter a number. Use 0 if there is none.')).toHaveLength(4);
    await fill('250');
    await type('Protein (g)', '90');
    await press('Save food');
    expect(screen.getByText(/more than the food can hold/)).toBeOnTheScreen();
    expect(api.createFood).not.toHaveBeenCalled();
  });

  it('edits and deletes your own food (FR-1.18)', async () => {
    api.myFoods.mockResolvedValue({ foods: [custom] });
    api.updateFood.mockResolvedValue({ food: { ...custom, name: 'Banana shake' } });
    api.deleteFood.mockResolvedValue({ done: true });
    await openAdd();
    await fireEvent.press(screen.getByRole('tab', { name: 'My foods' }));
    await seen('Protein shake');
    await press('Protein shake');
    await at('/food');
    await press('Edit this food');
    await at('/custom-food');
    await type('Name', 'Banana shake');
    await press('Remove serving 2');
    await press('Save food');
    await at('/food');
    await seen('Banana shake');
    expect(api.updateFood).toHaveBeenCalledWith(
      'shake',
      expect.objectContaining({
        name: 'Banana shake',
        servings: [{ id: PLATE_ID, name: '1 plate', grams: 300, isDefault: true }],
      }),
    );

    await press('Edit this food');
    await at('/custom-food');
    await press('Delete this food');
    expect(api.deleteFood).not.toHaveBeenCalled();
    await press('Yes, delete');
    await at('/home');
    expect(api.deleteFood).toHaveBeenCalledWith('shake');
  });
});

it('copies a meal from the day before (FR-1.22)', async () => {
  const entry = entryOf({ date: yesterday });
  api.day.mockImplementation((date: string) =>
    Promise.resolve(dayWith(date, date === yesterday ? [entry] : [])),
  );
  api.copyMeal.mockResolvedValue({ entries: [{ ...entry, id: 'entry-9', date: today }] });
  await openHome();
  await press('Copy Lunch from another day');
  await at('/copy-meal');
  await seen('1 plate · 480 kcal');
  await press('Copy these foods');
  await at('/home');
  expect(api.copyMeal).toHaveBeenCalledWith(today, { fromDate: yesterday, meal: 'lunch' });
  await seenTimes('480 kcal', 3);
});

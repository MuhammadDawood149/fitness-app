// Home (FR-0.26) and Profile: viewing and editing answers (FR-0.22), weights (FR-0.23), asking
// before replacing your own target (FR-0.17, T-9), and deleting the account (FR-0.24, T-13).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { poundsToKg } from '@easyfit/shared';
import type { MeResponse } from '@easyfit/shared';
import { api, ApiError, completedMe, fullProfile, fullTarget, meAtStep } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

/** A finished user whose calorie target is one they typed in themselves. */
function withOwnTarget(): MeResponse {
  return { ...completedMe(), target: { ...fullTarget, kcal: 1700, isCustom: true } };
}

/** A finished user who uses imperial units. */
function imperialMe(heightCm: number, weightKg: number): MeResponse {
  return {
    ...completedMe(),
    profile: { ...fullProfile, unitSystem: 'imperial', heightCm },
    currentWeight: { entryDate: '2026-12-01', weightKg },
  };
}

async function openProfile() {
  await renderApp();
  await waitFor(() => expect(screen).toHavePathname('/home'));
  await fireEvent.press(screen.getByRole('button', { name: 'Your profile' }));
  await waitFor(() => expect(screen).toHavePathname('/profile'));
}

async function openEdit(row: string, path: string) {
  await openProfile();
  await fireEvent.press(screen.getByRole('button', { name: row }));
  await waitFor(() => expect(screen).toHavePathname(path));
}

beforeEach(() => {
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
});

describe('Home (FR-0.26)', () => {
  it("shows today's four targets with the reason", async () => {
    await renderApp();
    await waitFor(() => expect(screen.getByText('Hi, Sara')).toBeOnTheScreen());
    expect(screen.getByText('1,800 kcal')).toBeOnTheScreen();
    expect(screen.getByText('0 / 112 g')).toBeOnTheScreen();
    expect(screen.getByText('0 / 203 g')).toBeOnTheScreen();
    expect(screen.getByText('0 / 60 g')).toBeOnTheScreen();
    expect(screen.getByText('Based on your weight, activity and goal.')).toBeOnTheScreen();
  });

  it('says when the target is the one the user set', async () => {
    api.me.mockResolvedValue(withOwnTarget());
    await renderApp();
    await waitFor(() => expect(screen.getByText('1,700 kcal')).toBeOnTheScreen());
    expect(screen.getByText('This is your own target.')).toBeOnTheScreen();
  });
});

describe('Profile (FR-0.22)', () => {
  it('shows height and weight back in feet, inches and pounds (T-5)', async () => {
    api.me.mockResolvedValue(imperialMe(175.3, 79.8));
    await openProfile();
    expect(screen.getByText('5 ft 9 in, 176 lb')).toBeOnTheScreen();
  });

  it('stays closed until onboarding is finished (FR-0.7)', async () => {
    api.me.mockResolvedValue(meAtStep(3));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));

    await act(() => router.push('/profile'));

    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));
  });

  it('saves a changed answer and goes back to Profile with fresh data', async () => {
    api.updateProfile.mockResolvedValue({ needsConfirm: false, target: fullTarget });
    await openEdit('Activity', '/profile/activity');
    expect(screen.getByRole('radio', { name: 'Moderately active' })).toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Very active' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(api.updateProfile).toHaveBeenCalledWith({
      activityLevel: 'very_active',
      confirmReplaceCustom: undefined,
    });
    await waitFor(() => expect(screen).toHavePathname('/profile'));
    expect(api.me.mock.calls.length).toBeGreaterThan(1); // reloaded after the change
  });

  it('refuses a date of birth under 16 without deleting anything', async () => {
    api.updateProfile.mockRejectedValue(new ApiError(403, 'UNDER_16', 'Too young'));
    await openEdit('About you', '/profile/about');

    await fireEvent.changeText(screen.getByLabelText('Year'), '2015');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(
        screen.getByText(
          "EasyFit is for people aged 16 and over, so this date of birth can't be saved.",
        ),
      ).toBeOnTheScreen(),
    );
    expect(screen).toHavePathname('/profile/about');
    expect(api.deleteAccount).not.toHaveBeenCalled();
  });

  it('saves "not yet" for training without the details', async () => {
    api.saveGym.mockResolvedValue({ gym: { ...completedMe().gym, trains: false } });
    await openEdit('Training', '/profile/training');

    await fireEvent.press(screen.getByRole('radio', { name: 'Not yet' }));
    expect(screen.queryByRole('radio', { name: 'Intermediate' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(api.saveGym).toHaveBeenCalledWith({ trains: false });
    await waitFor(() => expect(screen).toHavePathname('/profile'));
  });
});

describe('weight and the ask-first rule (FR-0.17, FR-0.23, T-9)', () => {
  it('asks before replacing your own target, then saves with the answer', async () => {
    api.me.mockResolvedValue(withOwnTarget());
    api.saveWeight
      .mockResolvedValueOnce({ needsConfirm: true, canKeepCustom: true })
      .mockResolvedValueOnce({ needsConfirm: false, target: fullTarget });
    await openEdit('Height and weight', '/profile/body');

    await fireEvent.changeText(screen.getByLabelText('Current weight (kg)'), '75');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(
        screen.getByText(
          'You set your own calorie target. This change gives a new calculated target. Which one should EasyFit use?',
        ),
      ).toBeOnTheScreen(),
    );
    expect(api.saveWeight).toHaveBeenLastCalledWith(75, undefined);
    expect(screen.getByRole('button', { name: 'Keep my own target' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Use the new calculated target' }));

    expect(api.saveWeight).toHaveBeenLastCalledWith(75, true);
    await waitFor(() => expect(screen).toHavePathname('/profile'));
  });

  it('offers only "replace" when your own target would no longer be safe', async () => {
    api.me.mockResolvedValue(withOwnTarget());
    api.updateProfile.mockResolvedValue({ needsConfirm: true, canKeepCustom: false });
    await openEdit('Height and weight', '/profile/body');

    await fireEvent.changeText(screen.getByLabelText('Height (cm)'), '150');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(
        screen.getByText(
          'You set your own calorie target, but after this change it would be outside the safe range, so the new calculated target will replace it.',
        ),
      ).toBeOnTheScreen(),
    );
    expect(screen.queryByRole('button', { name: 'Keep my own target' })).toBeNull();
    expect(api.saveWeight).not.toHaveBeenCalled();
  });

  it('sends only what changed, so an untouched imperial height is not rounded (D-47)', async () => {
    api.me.mockResolvedValue(imperialMe(175, 80));
    api.saveWeight.mockResolvedValue({ needsConfirm: false, target: fullTarget });
    await openEdit('Height and weight', '/profile/body');
    expect(screen.getByLabelText('Feet')).toHaveDisplayValue('5');
    expect(screen.getByLabelText('Inches')).toHaveDisplayValue('9');

    await fireEvent.changeText(screen.getByLabelText('Current weight (lb)'), '170');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(api.updateProfile).not.toHaveBeenCalled(); // 5 ft 9 in would be 175.3, not 175
    expect(api.saveWeight).toHaveBeenCalledWith(poundsToKg(170), undefined);
    await waitFor(() => expect(screen).toHavePathname('/profile'));
  });
});

describe('daily calorie target (FR-0.16)', () => {
  it('shows the lowest allowed number when your own target is refused (T-8)', async () => {
    api.setCustomTarget.mockRejectedValue(
      new ApiError(422, 'BELOW_MINIMUM', 'Too low', 'kcal', 1500),
    );
    await openEdit('Daily calorie target', '/profile/target');

    await fireEvent.changeText(screen.getByLabelText('My daily calories (kcal)'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Save my own target' }));

    await waitFor(() =>
      expect(
        screen.getByText(
          "That's below the safe minimum for you. The lowest you can set is 1,500 kcal.",
        ),
      ).toBeOnTheScreen(),
    );
    expect(api.setCustomTarget).toHaveBeenCalledWith(1000);
  });

  it('goes back to the calculated target', async () => {
    api.me.mockResolvedValue(withOwnTarget());
    api.clearCustomTarget.mockResolvedValue({ needsConfirm: false, target: fullTarget });
    await openEdit('Daily calorie target', '/profile/target');
    expect(screen.getByText('This is your own target.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Use the calculated target' }));

    expect(api.clearCustomTarget).toHaveBeenCalled();
    await waitFor(() => expect(screen).toHavePathname('/profile'));
  });
});

describe('deleting the account (FR-0.24, T-13)', () => {
  it('needs DELETE typed, then deletes and signs out', async () => {
    api.deleteAccount.mockResolvedValue({ deleted: true });
    await openProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await waitFor(() => expect(screen).toHavePathname('/profile/delete-account'));

    const button = screen.getByRole('button', { name: 'Delete my account' });
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'delete');
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await fireEvent.press(button);

    expect(api.deleteAccount).toHaveBeenCalled();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });
});

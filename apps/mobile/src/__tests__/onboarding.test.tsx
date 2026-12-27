// Onboarding (SRS section 9): resuming at the saved step, each step's answers, the under-16
// stop, skipping Step 6, and the targets step with "set my own" (FR-0.7 to FR-0.21, T-4).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { BackHandler } from 'react-native';
import { feetInchesToCm, poundsToKg } from '@easyfit/shared';
import { api, ApiError, completedMe, meAtStep, preview } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

/** Step 5 answered "not yet": all training details empty (D-28). */
const notTraining = {
  trains: false,
  daysPerWeek: null,
  experience: null,
  equipment: null,
  planChoice: null,
  limitsNote: null,
};

function signedIn() {
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
}

/** /me answers `before` until a step is saved, then `after`. */
function meChanges(before: ReturnType<typeof meAtStep>, after: ReturnType<typeof meAtStep>) {
  api.me.mockResolvedValue(before);
  api.saveStep.mockImplementation(() => {
    api.me.mockResolvedValue(after);
    return Promise.resolve({ onboardingStep: after.onboarding.step });
  });
}

beforeEach(signedIn);

describe('the onboarding gate (FR-0.7)', () => {
  it('sends a new user to Step 1', async () => {
    api.me.mockResolvedValue(meAtStep(1));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/about-you'));
    expect(screen.getByText('Step 1 of 7')).toBeOnTheScreen();
  });

  it('resumes at the saved step after the app is closed', async () => {
    api.me.mockResolvedValue(meAtStep(4));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/goal'));
    expect(screen.getByText('Step 4 of 7')).toBeOnTheScreen();
  });

  it('keeps Home closed until onboarding is finished', async () => {
    api.me.mockResolvedValue(meAtStep(3));
    await renderApp('/home');
    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));
  });

  it('does not open a step the user has not reached', async () => {
    api.me.mockResolvedValue(meAtStep(2));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));

    await act(() => router.push('/onboarding/targets'));

    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));
  });

  it('goes back to the previous step with the saved answer, even after a restart', async () => {
    api.me.mockResolvedValue(meAtStep(4));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/goal'));

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));
    expect(screen.getByRole('radio', { name: 'Moderately active' })).toBeChecked();
  });

  it('keeps the training details closed for someone who said "not yet"', async () => {
    api.me.mockResolvedValue(meAtStep(7, notTraining));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/targets'));

    await act(() => router.push('/onboarding/training-details'));

    await waitFor(() => expect(screen).toHavePathname('/onboarding/targets'));
  });

  it('offers "Try again" when the profile cannot be loaded', async () => {
    api.me.mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'offline'));
    await renderApp();
    await waitFor(() =>
      expect(
        screen.getByText("Can't reach EasyFit. Check your internet connection and try again."),
      ).toBeOnTheScreen(),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen).toHavePathname('/home'));
  });
});

describe('Step 1: about you (FR-0.8)', () => {
  it('saves the answers and opens Step 2', async () => {
    meChanges(meAtStep(1), meAtStep(2));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/about-you'));

    await fireEvent.changeText(screen.getByLabelText('Your name'), '  Sara ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Female' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '17');
    await fireEvent.changeText(screen.getByLabelText('Month'), '5');
    await fireEvent.changeText(screen.getByLabelText('Year'), '2000');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(api.saveStep).toHaveBeenCalledWith({
      step: 1,
      displayName: 'Sara',
      sex: 'female',
      dateOfBirth: '2000-05-17',
    });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));
  });

  it('refuses a date that does not exist', async () => {
    api.me.mockResolvedValue(meAtStep(1));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/about-you'));

    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Sara');
    await fireEvent.press(screen.getByRole('radio', { name: 'Male' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '31');
    await fireEvent.changeText(screen.getByLabelText('Month'), '2');
    await fireEvent.changeText(screen.getByLabelText('Year'), '2001');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText('Enter your real date of birth.')).toBeOnTheScreen();
    expect(api.saveStep).not.toHaveBeenCalled();
  });
});

describe('the under-16 stop (FR-0.9, D-3, T-4)', () => {
  it('shows the message, deletes the account and signs out', async () => {
    const backListener = jest.spyOn(BackHandler, 'addEventListener');
    api.me.mockResolvedValue(meAtStep(1));
    api.saveStep.mockRejectedValue(new ApiError(403, 'UNDER_16', 'Too young'));
    api.under16.mockResolvedValue({ deleted: true });
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/about-you'));

    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Ali');
    await fireEvent.press(screen.getByRole('radio', { name: 'Male' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '1');
    await fireEvent.changeText(screen.getByLabelText('Month'), '1');
    await fireEvent.changeText(screen.getByLabelText('Year'), '2015');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(screen).toHavePathname('/onboarding/under-16'));
    expect(screen.getByText('Sorry, EasyFit is for people aged 16 and over')).toBeOnTheScreen();
    // Android's Back button is swallowed: no going back to change the date (D-3).
    const onBack = backListener.mock.calls.findLast(
      ([event]) => event === 'hardwareBackPress',
    )?.[1];
    expect(onBack?.({ type: 'hardwareBackPress', timeStamp: 0 })).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(api.under16).toHaveBeenCalledWith('2015-01-01');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });
});

describe('the under-16 stop after going back to Step 1 (D-46)', () => {
  it('deletes the account that already has a profile', async () => {
    api.me.mockResolvedValue(meAtStep(2));
    api.saveStep.mockRejectedValue(new ApiError(403, 'UNDER_16', 'Too young'));
    api.under16.mockRejectedValue(new ApiError(409, 'PROFILE_EXISTS', 'Has a profile'));
    api.deleteAccount.mockResolvedValue({ deleted: true });
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(screen.getByDisplayValue('Sara')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByLabelText('Year'), '2015');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(screen).toHavePathname('/onboarding/under-16'));
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(api.deleteAccount).toHaveBeenCalled();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });
});

describe('Step 2: your body (FR-0.10)', () => {
  it('converts imperial answers to metric before saving', async () => {
    meChanges(meAtStep(2), meAtStep(3));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));

    await fireEvent.press(screen.getByRole('radio', { name: 'Imperial' }));
    await fireEvent.changeText(screen.getByLabelText('Feet'), '5');
    await fireEvent.changeText(screen.getByLabelText('Inches'), '5');
    await fireEvent.changeText(screen.getByLabelText('Current weight (lb)'), '154');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(api.saveStep).toHaveBeenCalledWith({
      step: 2,
      unitSystem: 'imperial',
      heightCm: feetInchesToCm(5, 5),
      weightKg: poundsToKg(154),
    });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));
  });

  it('keeps typed numbers when switching units', async () => {
    api.me.mockResolvedValue(meAtStep(2));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));

    await fireEvent.changeText(screen.getByLabelText('Height (cm)'), '180');
    await fireEvent.changeText(screen.getByLabelText('Current weight (kg)'), '80');
    await fireEvent.press(screen.getByRole('radio', { name: 'Imperial' }));

    expect(screen.getByLabelText('Feet')).toHaveDisplayValue('5');
    expect(screen.getByLabelText('Inches')).toHaveDisplayValue('11');
    expect(screen.getByLabelText('Current weight (lb)')).toHaveDisplayValue('176');
  });

  it('refuses a height outside the allowed range', async () => {
    api.me.mockResolvedValue(meAtStep(2));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/body'));

    await fireEvent.changeText(screen.getByLabelText('Height (cm)'), '90');
    await fireEvent.changeText(screen.getByLabelText('Current weight (kg)'), '70,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText('Enter a height between 120 and 230 cm.')).toBeOnTheScreen();
    expect(api.saveStep).not.toHaveBeenCalled();
  });
});

describe('Steps 3 to 6', () => {
  it('saves the activity level (FR-0.11)', async () => {
    meChanges(meAtStep(3), meAtStep(4));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));

    await fireEvent.press(screen.getByRole('radio', { name: 'Very active' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(api.saveStep).toHaveBeenCalledWith({ step: 3, activityLevel: 'very_active' });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/goal'));
  });

  it('keeps the answer when the network drops, and saves it on retry (NFR-0.11)', async () => {
    api.me.mockResolvedValue(meAtStep(3));
    api.saveStep.mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'offline'));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));

    await fireEvent.press(screen.getByRole('radio', { name: 'Very active' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() =>
      expect(
        screen.getByText("Can't reach EasyFit. Check your internet connection and try again."),
      ).toBeOnTheScreen(),
    );
    expect(screen).toHavePathname('/onboarding/activity');
    expect(screen.getByRole('radio', { name: 'Very active' })).toBeChecked();

    api.saveStep.mockImplementation(() => {
      api.me.mockResolvedValue(meAtStep(4));
      return Promise.resolve({ onboardingStep: 4 });
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(api.saveStep).toHaveBeenLastCalledWith({ step: 3, activityLevel: 'very_active' });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/goal'));
  });

  it('explains the target weight in text that can wrap on a small screen (FR-0.13, NFR-0.12)', async () => {
    api.me.mockResolvedValue(meAtStep(4));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/goal'));

    expect(
      screen.getByText('Shown as progress later. It never changes your daily target.'),
    ).toBeOnTheScreen();
  });

  it('asks for a pace only when losing or gaining (FR-0.12, FR-0.13)', async () => {
    meChanges(meAtStep(4), meAtStep(5));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/goal'));

    await fireEvent.press(screen.getByRole('radio', { name: 'Gain weight' }));
    expect(screen.getByRole('radio', { name: 'Slow' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Keep my weight' }));
    expect(screen.queryByRole('radio', { name: 'Slow' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(api.saveStep).toHaveBeenCalledWith({
      step: 4,
      goal: 'maintain',
      pace: null,
      targetWeightKg: null,
    });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/training'));
  });

  it('skips the training details after "not yet" (FR-0.18)', async () => {
    meChanges(meAtStep(5), meAtStep(7, notTraining));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/training'));

    await fireEvent.press(screen.getByRole('radio', { name: 'Not yet' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(api.saveStep).toHaveBeenCalledWith({ step: 5, trains: false });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/targets'));
  });

  it('saves the training details (FR-0.19 to FR-0.21)', async () => {
    const empty = {
      trains: true,
      daysPerWeek: null,
      experience: null,
      equipment: null,
      planChoice: null,
      limitsNote: null,
    };
    meChanges(meAtStep(6, empty), meAtStep(7));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/onboarding/training-details'));

    const finish = screen.getByRole('button', { name: 'Continue' });
    expect(finish).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: '4' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Intermediate' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Dumbbells at home' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Suggest one for me' }));
    await fireEvent.changeText(screen.getByLabelText('Injuries or limits'), '  bad knee ');
    await fireEvent.press(finish);

    expect(api.saveStep).toHaveBeenCalledWith({
      step: 6,
      daysPerWeek: 4,
      experience: 'intermediate',
      equipment: 'home_dumbbells',
      planChoice: 'suggest',
      limitsNote: 'bad knee',
    });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/targets'));
  });
});

describe('Step 7: your targets (FR-0.14 to FR-0.16)', () => {
  async function openTargets() {
    api.me.mockResolvedValue(meAtStep(7));
    await renderApp();
    await waitFor(() => expect(screen.getByText('1,650 kcal')).toBeOnTheScreen());
  }

  it('shows the calculated targets with the reason', async () => {
    await openTargets();
    expect(screen.getByText('Based on your weight, activity and goal.')).toBeOnTheScreen();
    expect(screen.getByText('112 g')).toBeOnTheScreen();
    expect(screen.getByText('178 g')).toBeOnTheScreen();
    expect(screen.getByText('55 g')).toBeOnTheScreen();
    expect(api.previewTargets).toHaveBeenCalledWith({
      sex: 'female',
      dateOfBirth: '2000-05-17',
      heightCm: 165,
      weightKg: 70,
      activityLevel: 'moderate',
      goal: 'lose',
      pace: 'steady',
    });
  });

  it('explains when a safety limit changed the number', async () => {
    api.previewTargets.mockResolvedValue({ ...preview, limitApplied: 'MINIMUM' });
    await openTargets();
    expect(
      screen.getByText('We raised this to the safe minimum for your body type.'),
    ).toBeOnTheScreen();
  });

  it('finishes only after the guidance notice is accepted, then opens Home', async () => {
    await openTargets();
    api.completeOnboarding.mockImplementation(() => {
      api.me.mockResolvedValue(completedMe());
      return Promise.resolve({ needsConfirm: false, target: completedMe().target });
    });

    const finish = screen.getByRole('button', { name: 'Finish' });
    expect(finish).toBeDisabled();
    await fireEvent.press(
      screen.getByRole('checkbox', {
        name: 'I understand EasyFit gives general guidance, not medical advice.',
      }),
    );
    await fireEvent.press(finish);

    expect(api.completeOnboarding).toHaveBeenCalled();
    expect(api.setCustomTarget).not.toHaveBeenCalled();
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });

  it('shows the lowest allowed number when a custom target is refused, and lets the user fix it', async () => {
    await openTargets();
    api.completeOnboarding.mockResolvedValue({ needsConfirm: false, target: null });
    api.setCustomTarget
      .mockRejectedValueOnce(new ApiError(422, 'BELOW_MINIMUM', 'Too low', 'kcal', 1500))
      .mockImplementationOnce(() => {
        api.me.mockResolvedValue(completedMe());
        return Promise.resolve({ needsConfirm: false, target: completedMe().target });
      });

    await fireEvent.press(screen.getByRole('button', { name: 'Set my own calorie target' }));
    await fireEvent.changeText(screen.getByLabelText('My daily calories (kcal)'), '1000');
    await fireEvent.press(
      screen.getByRole('checkbox', {
        name: 'I understand EasyFit gives general guidance, not medical advice.',
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));

    await waitFor(() =>
      expect(
        screen.getByText(
          "That's below the safe minimum for you. The lowest you can set is 1,500 kcal.",
        ),
      ).toBeOnTheScreen(),
    );
    expect(screen).toHavePathname('/onboarding/targets');

    await fireEvent.changeText(screen.getByLabelText('My daily calories (kcal)'), '1500');
    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));

    expect(api.setCustomTarget).toHaveBeenLastCalledWith(1500);
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });
});

// App-wide rules from the SRS that no single screen test covers: tap target size and input
// labels (NFR-0.9), neutral wording (NFR-0.10) and no secret keys in the app (NFR-0.5).
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { act, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import en from '@/i18n/en.json';
import { touchSize } from '@/theme';
import { api, meAtStep } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

describe('tap targets (NFR-0.9)', () => {
  it('the theme minimum is 48 dp', () => {
    expect(touchSize).toBeGreaterThanOrEqual(48);
  });

  it.each(['primary', 'secondary', 'link', 'danger'] as const)(
    '%s buttons are at least 48 dp tall',
    async (variant) => {
      await render(<Button label="Go" variant={variant} onPress={() => undefined} />);
      const style = StyleSheet.flatten(screen.getByRole('button').props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
    },
  );
});

describe('every input has a label (NFR-0.9)', () => {
  // Each screen with text fields, and what /me must say for the user to be allowed there.
  const screens: [string, number | 'done' | 'signed-out'][] = [
    ['/email', 'signed-out'],
    ['/forgot-password', 'signed-out'],
    ['/onboarding/about-you', 1],
    ['/onboarding/body', 2],
    ['/onboarding/goal', 4],
    ['/onboarding/training-details', 6],
    ['/profile/body', 'done'],
    ['/profile/target', 'done'],
    ['/profile/delete-account', 'done'],
    ['/add-food', 'done'],
    ['/food?foodId=biryani', 'done'],
    ['/custom-food', 'done'],
    ['/exercises', 'done'],
    ['/custom-exercise', 'done'],
    ['/start-training', 'done'],
  ];

  it.each(screens)('%s', async (path, state) => {
    if (state !== 'signed-out') {
      auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
      if (state !== 'done') api.me.mockResolvedValue(meAtStep(state));
    }
    await renderApp(state === 'signed-out' ? path : '/');
    if (state === 'done') {
      // Profile screens are reached from Home, once the profile has loaded.
      await waitFor(() => expect(screen).toHavePathname('/home'));
      await act(() => router.push(path as never));
    }
    await waitFor(() => expect(screen).toHavePathname(path.replace(/\?.*/, '')));

    // Every text field, empty or not. Each must carry its visible label for screen readers.
    await waitFor(() => expect(screen.getAllByDisplayValue(/.*/).length).toBeGreaterThan(0));
    const inputs = screen.getAllByDisplayValue(/.*/);
    for (const input of inputs) {
      expect(input.props.accessibilityLabel).toEqual(expect.any(String));
      expect(input.props.accessibilityLabel).not.toBe('');
    }
  });
});

describe('neutral wording (NFR-0.10)', () => {
  /** Every English string with its key, e.g. ["onboarding.goal.lose", "Lose weight"]. */
  function strings(node: unknown, prefix = ''): [string, string][] {
    if (typeof node === 'string') return [[prefix, node]];
    return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
      strings(value, prefix ? `${prefix}.${key}` : key),
    );
  }

  // "Fat" the nutrient must be shown with the other targets (FR-0.15), so its label is allowed.
  const NUTRIENT_LABELS = new Set(['onboarding.targets.fat', 'food.custom.fat']);
  const JUDGING_WORDS =
    /\b(overweight|obese|obesity|fat|bad|skinny|ideal weight|normal weight|cheat|failed|guilty)\b/i;

  it('no screen text uses judging words about bodies', () => {
    const offending = strings(en).filter(
      ([key, text]) => !NUTRIENT_LABELS.has(key) && JUDGING_WORDS.test(text),
    );
    expect(offending).toEqual([]);
  });
});

describe('no secret keys in the app (NFR-0.5)', () => {
  // Jest runs in Node, but the app's TypeScript setup has no Node types (the app never runs in
  // Node), so the few file functions this test needs are typed here.
  const { readFileSync, readdirSync, statSync } = jest.requireActual<{
    readFileSync(path: string, encoding: 'utf8'): string;
    readdirSync(path: string): string[];
    statSync(path: string): { isDirectory(): boolean };
  }>('fs');
  const { join } = jest.requireActual<{ join(...parts: string[]): string }>('path');
  const appRoot = join(jest.requireActual<{ cwd(): string }>('process').cwd());

  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });
  }

  it('the app code never mentions the service-role key', () => {
    const sources = [...files(join(appRoot, 'src')), join(appRoot, 'app.json')].filter(
      (path) => !path.endsWith('phase-0-rules.test.tsx'),
    );
    const mentions = sources.filter((path) =>
      /service[_-]?role|sb_secret_/i.test(readFileSync(path, 'utf8')),
    );
    expect(mentions).toEqual([]);
  });
});

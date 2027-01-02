// Phase 7: the Urdu texts, font, numbers and choosing the language.
import { Alert } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthProvider';
import { Text } from '@/components/Text';
import i18n from '@/i18n';
import en from '@/i18n/en.json';
import { LanguageChoice, useAccountLanguage } from '@/i18n/LanguageChoice';
import ur from '@/i18n/ur.json';
import words from '@/i18n/words-ur.json';
import { formatDay, formatNumber, weekdayName } from '@/lib/format';
import { api, completedMe } from '@/testing/mock-api';
import { fakeSession, readSavedSession } from '@/testing/mock-supabase';
import { font } from '@/theme';

// What was chosen on this phone and is not yet in the account.
let mockUnsent: string | null = null;
jest.mock('@/i18n/language', () => ({
  ...jest.requireActual<object>('@/i18n/language'),
  readUnsent: async () => mockUnsent,
  forgetUnsent: async () => void (mockUnsent = null),
}));

type Tree = { [key: string]: string | Tree };
const flat = (tree: Tree, path = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[path + key, value]] : flat(value, `${path}${key}.`),
  );
const urdu = new Map(flat(ur));

describe('ur.json (NFR-7.1, T7-11)', () => {
  it('has exactly the same keys as en.json', () => {
    expect([...urdu.keys()].sort()).toEqual(
      flat(en)
        .map(([key]) => key)
        .sort(),
    );
  });

  it('has the same open places and links in every text', () => {
    const places = (text: string) => (text.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort();
    for (const [key, text] of flat(en))
      expect([key, places(urdu.get(key) ?? '')]).toEqual([key, places(text)]);
  });

  it('leaves nothing in English, except names, units and the word to type', () => {
    const left = [...urdu].filter(([, text]) => {
      const words = text.replace(/\{\{\w+\}\}/g, '').match(/[A-Za-z]{2,}/g) ?? [];
      return words.length > 0 && !/[\u0600-\u06FF]/.test(text);
    });
    expect(left.map(([key]) => key).sort()).toEqual([
      'app.name',
      'auth.emailPlaceholder',
      'day.kcal',
      'food.line',
      'gym.workout.kg',
      'gym.workout.lb',
      'language.en',
      'onboarding.body.imperialHint',
      'onboarding.body.metricHint',
      'onboarding.targets.kcal',
      'profile.heightCm',
      'profile.weightKg',
      'profile.weightLb',
      'progress.cm',
      'progress.nameCm',
    ]);
  });
});

describe('names from the database (FR-7.8)', () => {
  const { readFileSync } = jest.requireActual<{
    readFileSync(path: string, encoding: 'utf8'): string;
  }>('fs');
  const lines = (path: string) =>
    readFileSync(`../../supabase/${path}`, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line.includes('|') && !line.startsWith('#'));
  const known = new Set(Object.keys(words));

  it('has an Urdu word for every serving', () => {
    const servings = lines('food-list/foods.txt').flatMap((line) =>
      (line.split('|')[2] ?? '').split(',').map((one) => one.slice(0, one.lastIndexOf('=')).trim()),
    );
    expect(servings.length).toBeGreaterThan(436);
    expect(servings.filter((name) => !known.has(name))).toEqual([]);
  });

  it('has an Urdu word for every ready-made plan, its text and its days', () => {
    const sql = readFileSync(
      '../../supabase/migrations/20261229100000_exercises_and_templates.sql',
      'utf8',
    );
    const rows = (table: string) =>
      [...sql.matchAll(new RegExp(`insert into public.${table}[^;]*;`, 'g'))].join('\n');
    const texts = [...(rows('workout_templates') + rows('template_days')).matchAll(/'([^']+)'/g)]
      .map(([, text = '']) => text)
      // The ids and the fixed words, such as 'full_gym'.
      .filter((text) => /^[A-Z]/.test(text));
    expect(texts.length).toBeGreaterThan(30);
    expect(texts.filter((name) => !known.has(name))).toEqual([]);
  });
});

describe('in Urdu', () => {
  beforeEach(() => i18n.changeLanguage('ur'));
  afterEach(() => i18n.changeLanguage('en'));

  it('writes numbers with the digits 0 to 9 (FR-7.6)', () => {
    expect(formatNumber(2220)).toBe('2,220');
    expect(formatDay('2026-12-28')).toMatch(/28/);
    expect(weekdayName(1)).toBe('پیر');
  });
});

it('uses the Nastaliq font with high lines for Urdu only (FR-7.5)', async () => {
  await render(
    <>
      <Text>روٹی</Text>
      <Text>Roti</Text>
    </>,
  );
  expect(screen.getByText('روٹی')).toHaveStyle({ fontFamily: font.urdu, lineHeight: 35.53 });
  expect(screen.getByText('Roti')).toHaveStyle({ fontFamily: font.text });
});

describe('choosing the language (FR-7.2, FR-7.3)', () => {
  function Synced() {
    useAccountLanguage(true);
    return <LanguageChoice />;
  }
  const meWith = (saved: 'en' | 'ur' | null) => {
    const me = completedMe();
    return { ...me, profile: me.profile && { ...me.profile, language: saved } };
  };
  const open = async (saved: 'en' | 'ur' | null, client = new QueryClient()) => {
    readSavedSession.mockResolvedValue(fakeSession());
    api.me.mockResolvedValue(meWith(saved));
    await render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <Synced />
        </AuthProvider>
      </QueryClientProvider>,
    );
  };
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => {
    alert.mockRestore();
    mockUnsent = null;
  });

  it('T7-2: says in the new language that the app restarts', async () => {
    await open('en');
    await fireEvent.press(screen.getByText('اردو'));
    expect(alert).toHaveBeenCalledWith(ur.language.notice, undefined, expect.any(Array));
  });

  it('T7-3: follows the language of the account on a second phone', async () => {
    await open('ur');
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(ur.language.notice, undefined, expect.any(Array)),
    );
    expect(api.updateProfile).not.toHaveBeenCalled();
  });

  it('saves the language in an account that has none yet', async () => {
    await open(null);
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ language: 'en' }));
    expect(alert).not.toHaveBeenCalled();
  });

  it('does not ask again because of an old copy on the phone', async () => {
    const client = new QueryClient();
    client.setQueryData(['me', fakeSession().user.id], meWith('ur'), { updatedAt: 0 });
    await open('en', client);
    await waitFor(() => expect(api.me).toHaveBeenCalled());
    await act(async () => undefined);
    expect(alert).not.toHaveBeenCalled();
  });

  it('what was just chosen on this phone wins over the account', async () => {
    mockUnsent = 'en';
    await open('ur');
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ language: 'en' }));
    await waitFor(() => expect(mockUnsent).toBeNull());
    expect(alert).not.toHaveBeenCalled();
  });
});

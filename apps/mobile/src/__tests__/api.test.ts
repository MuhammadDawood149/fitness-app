// The backend client: token, today's date, answers checked, errors read (SRS section 6).
import { api, ApiError } from '@/lib/api';

// This file tests the real client, not the stand-in the other tests use.
jest.unmock('@/lib/api');

import { config } from '@/lib/config';
import { localToday } from '@/lib/dates';
import { auth, fakeSession } from '@/testing/mock-supabase';

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

function answer(status: number, body: unknown) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

const me = {
  profile: null,
  currentWeight: null,
  gym: null,
  target: null,
  onboarding: { step: 1, completed: false },
};

beforeEach(() => {
  config.apiUrl = 'https://api.test/api';
  fetchMock.mockReset();
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
});

describe('api', () => {
  it('sends the sign-in token and the phone date, and checks the answer', async () => {
    fetchMock.mockReturnValue(answer(200, me));

    await expect(api.me()).resolves.toEqual(me);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`https://api.test/api/me?today=${localToday()}`);
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({ Authorization: 'Bearer access-token' });
  });

  it('adds today to a saved step', async () => {
    fetchMock.mockReturnValue(answer(200, { onboardingStep: 4 }));

    await api.saveStep({ step: 3, activityLevel: 'moderate' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({
      step: 3,
      activityLevel: 'moderate',
      today: localToday(),
    });
  });

  it('turns an error answer into an ApiError with its code, field and limit', async () => {
    fetchMock.mockReturnValue(
      answer(422, {
        error: { code: 'BELOW_MINIMUM', message: 'Too low', limitKcal: 1500 },
      }),
    );

    await expect(api.setCustomTarget(1000)).rejects.toMatchObject({
      status: 422,
      code: 'BELOW_MINIMUM',
      limitKcal: 1500,
    });
  });

  it('reports NETWORK when the backend cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    const error = await api.me().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: 'NETWORK' });
  });

  it('refuses an answer that does not match the schema', async () => {
    fetchMock.mockReturnValue(answer(200, { profile: 'not a profile' }));
    await expect(api.me()).rejects.toThrow();
  });
});

describe('localToday', () => {
  it('uses the local date, not UTC', () => {
    // 1 am local on 2 January: still 2 January here, whatever UTC says.
    expect(localToday(new Date(2027, 0, 2, 1, 0))).toBe('2027-01-02');
  });
});

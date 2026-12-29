// Weak signal: a request that gets no answer counts as offline after a while (NFR-1.5).
import type * as Api from '@/lib/api';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { auth, fakeSession } from '@/testing/mock-supabase';

const { api } = jest.requireActual<typeof Api>('@/lib/api');
const entry = {
  id: '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b11',
  date: '2026-12-29',
  meal: 'lunch' as const,
  foodId: '7b0c8a52-3f7e-4c55-9d53-0f3d3a1f2b12',
  amount: { grams: 100 },
};
const fetchMock = jest.fn();
const realFetch = globalThis.fetch;

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});
afterEach(() => {
  jest.useRealTimers();
  globalThis.fetch = realFetch;
});

it('gives up on an entry after 6 seconds and stops the request', async () => {
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  fetchMock.mockReturnValue(new Promise(() => undefined));
  const result = expect(api.addEntry(entry)).rejects.toMatchObject({ code: 'NETWORK' });
  await jest.advanceTimersByTimeAsync(5900);
  const { signal } = fetchMock.mock.calls[0][1];
  expect(signal.aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(200);
  await result;
  expect(signal.aborted).toBe(true);
});

it('counts a sign-in that could not be refreshed as offline, and sends nothing', async () => {
  auth.getSession.mockResolvedValue({
    data: { session: null },
    error: new AuthRetryableFetchError('offline', 0),
  });
  await expect(api.day('2026-12-29')).rejects.toMatchObject({ code: 'NETWORK' });
  expect(fetchMock).not.toHaveBeenCalled();
});

// T-15: a deliberately failing test, to prove a red CI check blocks merging.
// This branch is deleted after the check; never merge it.
import { expect, it } from 'vitest';

it('fails on purpose (T-15)', () => {
  expect(1 + 1).toBe(3);
});

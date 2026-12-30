import { describe, expect, it } from 'vitest';
import { isOlder } from './launch-api.ts';

describe('isOlder', () => {
  it.each([
    ['0.1.0', '0.1.1', true],
    ['0.9.0', '0.10.0', true],
    ['1.0.0', '1.0.0', false],
    ['1.0.0', '0.9.9', false],
  ])('%s before %s: %s', (a, b, older) => {
    expect(isOlder(a, b)).toBe(older);
  });
});

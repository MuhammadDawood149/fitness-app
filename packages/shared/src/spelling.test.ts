import { expect, it } from 'vitest';
import { foldSpelling } from './spelling.ts';

it.each([
  ['chawal', 'chaawal', 'chaval', 'Chawal '],
  ['qeema', 'keema', 'kima'],
  ['khichri', 'kichri', 'khichree'],
  ['bhindi', 'bindi', 'bhindee'],
  ['makkhan', 'makhan'],
  ['chai', 'chay', 'chaye'],
  ['phirni', 'firni'],
  ['aaloo', 'alu', 'aalu'],
])('T7-6: %s is written in one way, however it is typed', (...words) => {
  expect(new Set(words.map(foldSpelling)).size).toBe(1);
});

it('keeps different words different, and leaves numbers and Urdu letters alone', () => {
  expect(foldSpelling('chana')).not.toBe(foldSpelling('kana'));
  expect(foldSpelling('100 g')).toBe('100 g');
  expect(foldSpelling('چاول')).toBe('چاول');
});

// Searching on the phone finds the same foods as the database. The first part repeats the checks
// of supabase/tests/database/06_system_foods.test.sql with the real food list.
import { makeIndex, searchIndex } from '@/food/search';
import { biryani } from '@/testing/mock-api';

const { readFileSync } = jest.requireActual<{
  readFileSync(path: string, encoding: 'utf8'): string;
}>('fs');

const urdu = new Map(
  readFileSync('../../supabase/urdu/foods.txt', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes('|') && !line.startsWith('#'))
    .map((line) => line.split(' | ') as [string, string]),
);
const system = readFileSync('../../supabase/food-list/foods.txt', 'utf8')
  .split(/\r?\n/)
  .filter((line) => line.includes('|') && !line.startsWith('#'))
  .map((line) => {
    const [name = '', aliases = ''] = line.split('|').map((part) => part.trim());
    return {
      ...biryani,
      id: name,
      name,
      nameUr: urdu.get(name),
      aliases: aliases.split(/,\s*/).filter(Boolean),
    };
  });
const index = makeIndex([], system);
const names = (text: string, places = 20) =>
  searchIndex(index, text)
    .slice(0, places)
    .map((food) => food.name);

it('has the whole list', () => expect(system.length).toBeGreaterThanOrEqual(400));

it.each([
  ['roti', 20, 'Chapati (whole wheat)'],
  ['biriyani', 3, 'Chicken biryani'],
  ['bryani', 3, 'Chicken biryani'],
  ['biryani', 3, 'Chicken biryani'],
  ['nihari', 3, 'Beef nihari'],
  ['halem', 3, 'Haleem'],
  ['karahi', 5, 'Chicken karahi'],
  ['chai', 3, 'Chai with sugar'],
  ['lassi', 3, 'Lassi (sweet)'],
  ['anda', 20, 'Boiled egg'],
  ['kela', 3, 'Banana'],
  ['samosa', 3, 'Samosa (potato)'],
])('%s: the first %i foods include %s', (text, places, name) => {
  expect(names(text, places)).toContain(name);
});

it('T7-6: finds rice however it is written', () => {
  for (const text of ['chawal', 'chaawal', 'chaval', 'چاول'])
    expect(names(text, 3)).toContain('Boiled rice');
});

it.each([
  ['روٹی', 'Chapati (whole wheat)'],
  ['بریانی', 'Chicken biryani'],
  ['چائے', 'Chai with sugar'],
  ['انڈا', 'Boiled egg'],
  ['كيلا', 'Banana'], // typed on an Arabic keyboard
  ['آم', 'Mango'],
])('finds %s in Urdu letters (FR-7.10)', (text, name) => {
  expect(names(text, 5)).toContain(name);
});

it('T7-7, NFR-7.4: at least 90 of 100 Roman Urdu words find the food in the first 3', () => {
  const words = readFileSync('../../supabase/food-list/search-words.txt', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes(' = ') && !line.startsWith('#'))
    .map((line) => line.split(' = '));
  expect(words).toHaveLength(100);
  const known = new Set(system.map(({ name }) => name));
  const missed = words.filter(([text = '', foods = '']) => {
    const right = foods.split(' | ');
    expect(right.filter((food) => !known.has(food))).toEqual([]);
    return !names(text, 3).some((name) => right.includes(name));
  });
  // Says which ones, when there are too many.
  expect(missed.length > 10 ? missed : []).toEqual([]);
});

it('finds nothing for nonsense, and at most 20 foods', () => {
  expect(names('xyzfood')).toEqual([]);
  expect(names('100%_')).toEqual([]);
  expect(names('ch', 100)).toHaveLength(20);
});

it('measures likeness like Postgres', () => {
  // From the Postgres documentation: word_similarity('word', 'two words') is 0.8.
  const find = (text: string, name: string) =>
    searchIndex(makeIndex([], [{ ...biryani, name, aliases: [] }]), text).length;
  expect(find('word', 'two words')).toBe(1);
  expect(find('zzchappati', 'Zzchapati')).toBe(1);
  expect(find('chicken', 'Chocolate')).toBe(0);
});

it("shows the user's own foods first (FR-1.9)", () => {
  const own = { ...biryani, id: 'own', name: "Nani's biryani", isCustom: true };
  expect(searchIndex(makeIndex([own], system), 'BIRYANI')[0]?.id).toBe('own');
});

it('is fast: far below 500 ms even on a phone 10 times slower (NFR-1.1)', () => {
  const words = ['bi', 'bir', 'biry', 'biryani', 'chicken karahi', 'xyzfood'];
  const start = performance.now();
  for (let i = 0; i < 10; i++) for (const word of words) searchIndex(index, word);
  expect((performance.now() - start) / 60).toBeLessThan(50);
});

// Turns foods.txt and ingredients.tsv into the migration that loads the system foods (FR-1.1).
// Run: node supabase/food-list/build.mjs            writes the migration
//      node supabase/food-list/build.mjs --table    also prints every food, to check the numbers
//
// Once the migration has run on a database it must not change any more: later changes go through
// the admin routes (FR-1.6) or a new migration.
import console from 'node:console';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';

const MIGRATION = '../migrations/20261228100000_system_foods.sql';
const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sugar', 'sodium_mg'];
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8').split(/\r?\n/);
const round = (value) => Math.round(value * 100) / 100;

/** The same text always gives the same id, so every database has the same food ids. */
function idFor(text) {
  const hex = createHash('sha256').update(`easyfit:${text}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function readIngredients() {
  const [header, ...lines] = read('ingredients.tsv').filter(Boolean);
  const columns = header.split('\t');
  return new Map(
    lines.map((line) => {
      const row = Object.fromEntries(line.split('\t').map((value, i) => [columns[i], value]));
      // An empty value means USDA did not measure it, which is not the same as 0.
      for (const n of NUTRIENTS) row[n] = row[n] === '' ? null : Number(row[n]);
      return [row.key, row];
    }),
  );
}

/** "rice 500, oil 80 > 1500" → nutrients per 100 g of the finished dish. */
function calculate(recipe, ingredients) {
  const [list, cooked] = recipe.split('>');
  const weight = Number(cooked);
  if (!(weight > 0)) throw new Error(`No finished weight in "${recipe}"`);
  const parts = list.split(',').map((part) => {
    const [key, grams, ...rest] = part.trim().split(/\s+/);
    if (!ingredients.has(key)) throw new Error(`Unknown ingredient "${key}"`);
    if (!(Number(grams) > 0) || rest.length) throw new Error(`Bad amount in "${part}"`);
    return { ingredient: ingredients.get(key), grams: Number(grams) };
  });
  return Object.fromEntries(
    NUTRIENTS.map((n) => {
      // Unknown in a main ingredient: unknown for the dish. In a pinch of something: ignored.
      if (parts.some((p) => p.ingredient[n] === null && p.grams > weight * 0.03)) return [n, null];
      const total = parts.reduce((sum, p) => sum + ((p.ingredient[n] ?? 0) * p.grams) / 100, 0);
      return [n, round((total / weight) * 100)];
    }),
  );
}

function readFoods(ingredients) {
  const foods = [];
  let section = '';
  for (const line of read('foods.txt')) {
    if (line.startsWith('## ')) section = line.slice(3);
    if (!line.trim() || line.startsWith('#')) continue;
    try {
      const [name, aliases, servings, from] = line.split('|').map((part) => part.trim());
      const food = {
        section,
        name,
        aliases: aliases
          .split(',')
          .map((alias) => alias.trim())
          .filter(Boolean),
        servings: servings.split(',').map((serving) => {
          const at = serving.lastIndexOf('=');
          const grams = Number(serving.slice(at + 1));
          if (at < 1 || !(grams > 0)) throw new Error(`Bad serving "${serving}"`);
          return { name: serving.slice(0, at).trim(), grams };
        }),
      };
      if (/^[=~]/.test(from)) {
        const usda = ingredients.get(from.slice(1).trim());
        if (!usda) throw new Error(`Unknown ingredient "${from}"`);
        const closest = from.startsWith('~');
        food.values = Object.fromEntries(NUTRIENTS.map((n) => [n, usda[n]]));
        food.source = `USDA FoodData Central ${usda.fdc_id}${closest ? ' (closest food)' : ''}`;
        food.isEstimate = closest;
      } else {
        food.values = calculate(from, ingredients);
        food.source = 'Team estimate from a home recipe and USDA values';
        food.isEstimate = true;
      }
      foods.push(food);
    } catch (error) {
      throw new Error(`foods.txt, "${line.slice(0, 60)}": ${error.message}`, { cause: error });
    }
  }
  return foods;
}

/** Mistakes that are easy to make in the list and hard to see. */
function check(foods) {
  const problems = [];
  const names = new Set();
  for (const { name, aliases, servings, values } of foods) {
    const problem = (text) => problems.push(`${name}: ${text}`);
    if (names.has(name.toLowerCase())) problem('listed twice');
    names.add(name.toLowerCase());
    if (new Set(aliases).size !== aliases.length) problem('same other name twice');
    if (new Set(servings.map((s) => s.name)).size !== servings.length)
      problem('same serving twice');
    const { kcal, protein, carbs, fat } = values;
    if (protein + carbs + fat > 101) problem('more than 100 g of nutrients in 100 g');
    const fromMacros = 4 * protein + 4 * carbs + 9 * fat;
    // USDA counts fibre and some foods with their own factors, so small differences are normal.
    if (Math.abs(fromMacros - kcal) > Math.max(20, kcal * 0.2)) {
      problem(`${kcal} kcal, but the macros give ${Math.round(fromMacros)}`);
    }
  }
  const pakistani = foods.filter((food) => food.section.startsWith('Pakistani')).length;
  if (foods.length < 300) problems.push(`only ${foods.length} foods (FR-1.1 asks for 300)`);
  if (pakistani < 150) problems.push(`only ${pakistani} Pakistani foods (FR-1.1 asks for 150)`);
  console.log(`${foods.length} foods, ${pakistani} of them Pakistani`);
  return problems;
}

function toSql(foods) {
  const text = (value) => `'${value.replaceAll("'", "''")}'`;
  const list = (values) => `array[${values.map(text).join(', ')}]::text[]`;
  const foodRows = foods.map(({ name, aliases, values, source, isEstimate }) => {
    const numbers = NUTRIENTS.map((n) => values[n] ?? 'null').join(', ');
    return `  ('${idFor(name)}', ${text(name)}, ${list(aliases)}, ${numbers}, ${text(source)}, ${isEstimate})`;
  });
  const servingRows = foods.flatMap(({ name, servings }) =>
    servings.map(
      (serving, i) =>
        `  ('${idFor(`${name}/${serving.name}`)}', '${idFor(name)}', ${text(serving.name)}, ${serving.grams}, ${i === 0})`,
    ),
  );
  return `-- The system foods (FR-1.1 to FR-1.5). Written by supabase/food-list/build.mjs from foods.txt,
-- where the recipes are. Don't edit it by hand.
insert into public.foods (id, name, aliases, kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g, sugar_100g, sodium_mg_100g, source, is_estimate) values
${foodRows.join(',\n')};

insert into public.food_servings (id, food_id, name, grams, is_default) values
${servingRows.join(',\n')};
`;
}

const foods = readFoods(readIngredients());
if (process.argv.includes('--table')) {
  for (const { name, values, servings } of foods) {
    const { kcal, protein, carbs, fat } = values;
    const [first] = servings;
    const one = Math.round((kcal * first.grams) / 100);
    console.log(
      `${name} | ${kcal} ${protein} ${carbs} ${fat} | ${first.name}, ${first.grams} g: ${one} kcal`,
    );
  }
}
const problems = check(foods);
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  writeFileSync(new URL(MIGRATION, import.meta.url), toSql(foods));
}

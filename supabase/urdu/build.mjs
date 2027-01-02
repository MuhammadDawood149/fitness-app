// Turns foods.txt and exercise-steps.txt into the migration that adds the Urdu names and steps
// (FR-7.8, FR-7.9).
// Run: node supabase/urdu/build.mjs
//
// Once the migration has run on a database it must not change any more: corrections of the
// reviewer need a new migration.
import console from 'node:console';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';

const MIGRATION = '../migrations/20270102120000_urdu_names_and_steps.sql';
const lines = (name) =>
  readFileSync(new URL(name, import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.startsWith('#'));
const pairs = (name) => new Map(lines(name).map((line) => line.split(' | ')));
const text = (value) => `'${value.replaceAll("'", "''")}'`;

const problems = [];
const names = pairs('foods.txt');
for (const line of lines('../food-list/foods.txt')) {
  const name = line.split('|')[0].trim();
  if (!names.has(name)) problems.push(`No Urdu name: ${name}`);
}

const stepIn = pairs('exercise-steps.txt');
const exercises = [];
for (const line of lines('../exercise-list/exercises.txt')) {
  if (!line.startsWith('  ')) exercises.push({ name: line.split('|')[0].trim(), steps: [] });
  else if (stepIn.has(line.trim())) exercises.at(-1).steps.push(stepIn.get(line.trim()));
  else problems.push(`No Urdu step: ${line.trim()}`);
}

console.log(`${names.size} foods, ${exercises.length} exercises`);
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  writeFileSync(
    new URL(MIGRATION, import.meta.url),
    `-- The Urdu names of the system foods and the Urdu steps of the exercises (FR-7.8, FR-7.9).
-- Written by supabase/urdu/build.mjs. Don't edit it by hand.
update public.foods f set name_ur = u.name_ur
from (values
${[...names].map(([en, ur]) => `  (${text(en)}, ${text(ur)})`).join(',\n')}
) u (name, name_ur)
where f.owner_id is null and f.name = u.name;

update public.exercises e set how_to_ur = u.steps
from (values
${exercises.map(({ name, steps }) => `  (${text(name)}, array[${steps.map(text).join(', ')}])`).join(',\n')}
) u (name, steps)
where e.owner_id is null and e.name = u.name;
`,
  );
}

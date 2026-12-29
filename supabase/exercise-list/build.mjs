// Turns exercises.txt and templates.txt into the migration that loads the exercise library and
// the workout templates (FR-2.1, FR-2.4).
// Run: node supabase/exercise-list/build.mjs
//
// Once the migration has run on a database it must not change any more: later changes need a new
// migration (P2-D-17).
import console from 'node:console';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';

const MIGRATION = '../migrations/20261229100000_exercises_and_templates.sql';
// What a user with this equipment can do, from the least an exercise needs.
const EQUIPMENT = {
  none: ['full_gym', 'home_dumbbells', 'bodyweight'],
  dumbbells: ['full_gym', 'home_dumbbells'],
  gym: ['full_gym'],
};
const TYPES = {
  barbell: 'weight_reps',
  machine: 'weight_reps',
  dumbbell: 'weight_reps',
  bodyweight: 'bodyweight_reps',
  timed: 'timed',
};
const LEVELS = ['beginner', 'intermediate'];
const PRESCRIPTIONS = {
  '*': { beginner: [3, 6, 10, 120], intermediate: [4, 6, 10, 120] },
  '-': { beginner: [3, 10, 15, 90], intermediate: [3, 10, 15, 90] },
  '~': { beginner: [3, 20, 40, 90], intermediate: [3, 20, 40, 90] },
};

const problems = [];
const read = (name) =>
  readFileSync(new URL(name, import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.startsWith('#'));
const cells = (line) => line.split('|').map((part) => part.trim());
const words = (text) =>
  text
    .split(',')
    .map((word) => word.trim().replaceAll(' ', '_'))
    .filter(Boolean);

/** The same text always gives the same id, so every database has the same ids. */
function idFor(text) {
  const hex = createHash('sha256').update(`easyfit:${text}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function readExercises() {
  const exercises = new Map();
  let current;
  for (const line of read('exercises.txt')) {
    if (line.startsWith('  ')) {
      current.howTo.push(line.trim());
      continue;
    }
    const [name, primary, secondary, needs, load, joints] = cells(line);
    if (exercises.has(name)) problems.push(`${name}: listed twice`);
    if (!EQUIPMENT[needs]) problems.push(`${name}: unknown equipment "${needs}"`);
    if (!TYPES[load]) problems.push(`${name}: unknown load "${load}"`);
    if (joints === undefined) problems.push(`${name}: a part is missing`);
    current = {
      id: idFor(`exercise/${name}`),
      name,
      primary,
      secondary: words(secondary),
      equipment: EQUIPMENT[needs] ?? [],
      type: TYPES[load],
      load: load === 'timed' ? 'bodyweight' : load,
      joints: words(joints ?? ''),
      howTo: [],
    };
    exercises.set(name, current);
  }
  for (const { name, primary, secondary, howTo } of exercises.values()) {
    if (howTo.length < 3 || howTo.length > 5) problems.push(`${name}: ${howTo.length} steps`);
    if (secondary.includes(primary)) problems.push(`${name}: main muscle listed again`);
  }
  return exercises;
}

function readTemplates() {
  const days = new Map();
  const templates = [];
  let day;
  for (const line of read('templates.txt')) {
    const heading = /^\[(.+)\] (.+)$/.exec(line);
    if (heading) {
      day = { name: heading[2], lines: [] };
      days.set(heading[1], day);
    } else if (line.includes('|')) {
      const [equipment, split, keys, name, description] = cells(line);
      const list = keys.split(',').map((key) => days.get(key.trim()));
      if (list.includes(undefined)) problems.push(`${name}: unknown day in "${keys}"`);
      for (const level of LEVELS)
        templates.push({ equipment, split, name, description, level, days: list });
    } else {
      day.lines.push(line);
    }
  }
  return templates;
}

/** The exercises of a day for one level, as [name, sets, min, max, rest]. */
function exercisesOf(day, level) {
  return day.lines.flatMap((line) => {
    const [, extra, kind, names] = /^(\+ )?([*~-]) (.+)$/.exec(line) ?? [];
    if (!kind) {
      problems.push(`${day.name}: can't read "${line}"`);
      return [];
    }
    if (extra && level === 'beginner') return [];
    const [first, second = first] = names.split(' / ');
    return [[level === 'beginner' ? first : second, ...PRESCRIPTIONS[kind][level]]];
  });
}

const exercises = readExercises();
const templates = readTemplates();
const text = (value) => `'${value.replaceAll("'", "''")}'`;
const list = (values, type) => `array[${values.map(text).join(', ')}]::public.${type}[]`;

const exerciseRows = [...exercises.values()].map(
  (e) =>
    `  ('${e.id}', ${text(e.name)}, '${e.primary}', ${list(e.secondary, 'muscle')}, ${list(e.equipment, 'equipment')}, '${e.type}', '${e.load}', ${list(e.joints, 'joint')}, array[${e.howTo.map(text).join(', ')}])`,
);
const templateRows = [];
const dayRows = [];
const dayExerciseRows = [];
for (const { equipment, split, name, description, level, days } of templates) {
  const key = `template/${equipment}/${split}/${days.length}/${level}`;
  templateRows.push(
    `  ('${idFor(key)}', ${text(name)}, ${text(description)}, '${split}', ${days.length}, '${equipment}', '${level}')`,
  );
  days.forEach((day, d) => {
    const dayId = idFor(`${key}/${d + 1}`);
    dayRows.push(`  ('${dayId}', '${idFor(key)}', ${d + 1}, ${text(day.name)})`);
    const names = new Set();
    exercisesOf(day, level).forEach(([exerciseName, ...numbers], i) => {
      const exercise = exercises.get(exerciseName);
      const problem = (what) =>
        problems.push(`${equipment} ${day.name}: "${exerciseName}" ${what}`);
      if (!exercise) return problem('is not in the library');
      if (!exercise.equipment.includes(equipment)) problem('needs other equipment');
      if (names.has(exerciseName)) problem('is there twice');
      if ((exercise.type === 'timed') !== (numbers[1] === 20)) problem('has the wrong sign');
      names.add(exerciseName);
      dayExerciseRows.push(
        `  ('${idFor(`${key}/${d + 1}/${i + 1}`)}', '${dayId}', ${i + 1}, '${exercise.id}', ${numbers.join(', ')})`,
      );
    });
  });
}

console.log(`${exercises.size} exercises, ${templates.length} templates`);
if (problems.length > 0) {
  console.error([...new Set(problems)].join('\n'));
  process.exitCode = 1;
} else {
  writeFileSync(
    new URL(MIGRATION, import.meta.url),
    `-- The exercise library and the workout templates (FR-2.1, FR-2.4). Written by
-- supabase/exercise-list/build.mjs from exercises.txt and templates.txt. Don't edit it by hand.
insert into public.exercises (id, name, primary_muscle, secondary_muscles, equipment_levels, type, load_type, joint_tags, how_to) values
${exerciseRows.join(',\n')};

insert into public.workout_templates (id, name, description, split, days_per_week, equipment, level) values
${templateRows.join(',\n')};

insert into public.template_days (id, template_id, position, name) values
${dayRows.join(',\n')};

insert into public.template_exercises (id, template_day_id, position, exercise_id, sets, rep_min, rep_max, rest_seconds) values
${dayExerciseRows.join(',\n')};
`,
  );
}

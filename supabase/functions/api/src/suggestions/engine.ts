// The pattern engine (Phase 5 SRS section 3): fixed thresholds, no AI. It only finds things and
// proposes them; it never changes anything (FR-5.6). Everything here is a pure function.
import {
  addDays,
  trendOf,
  trendOn,
  type CheckIn,
  type DayWeight,
  type Equipment,
  type Exercise,
  type Goal,
  type PatternFinding,
  type Plan,
  type ProposalType,
  type ProposedChange,
  type Symptom,
  type WatchedFood,
  type Workout,
} from '@easyfit/shared';

type FoodFinding = Extract<PatternFinding, { kind: 'food_symptom' }>;
type PainFinding = Extract<PatternFinding, { kind: 'exercise_pain' }>;
type Swap = Extract<ProposedChange, { type: 'swap_exercise' }>;

/** One food on one day. `foodId` is empty when the food was deleted since. */
export interface EatenFood {
  date: string;
  foodId: string | null;
  foodName: string;
}

const average = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

// ---- 3.1 Food → symptom --------------------------------------------------------------------

/** Patterns look at this many days, up to yesterday: today isn't over. */
export const PATTERN_DAYS = 28;
const MIN_DAYS = 4;
const MIN_SHARE_WITH = 0.6;
const MIN_DIFFERENCE = 0.3;
const ALMOST_EVERY_DAY = 0.8;
/** Counting is exact, but 0.6 - 0.3 isn't. */
const EPSILON = 1e-9;

/**
 * Which foods may go with which symptom. Only days with a check-in and with food logged count.
 * A symptom belongs to a day when it came that day or the next. The day after the food is on
 * neither side, because a symptom then may still come from the food (P5-D-7).
 */
export function foodPatterns(
  eaten: readonly EatenFood[],
  checkIns: readonly CheckIn[],
  today: string,
): FoodFinding[] {
  const from = addDays(today, -PATTERN_DAYS);
  const symptomsOn = new Map(
    checkIns.map(({ date, symptoms }) => [date, new Set(symptoms.map((s) => s.symptom))]),
  );
  const loggedOn = new Set(eaten.map(({ date }) => date));
  const days = [...symptomsOn.keys()].filter(
    (date) => date >= from && date < today && loggedOn.has(date),
  );
  const foods = new Map<string, { name: string; dates: Set<string> }>();
  for (const { date, foodId, foodName } of eaten) {
    if (foodId === null) continue;
    const food = foods.get(foodId) ?? { name: foodName, dates: new Set() };
    food.dates.add(date);
    foods.set(foodId, food);
  }

  const best = new Map<string, { finding: FoodFinding; score: number }>();
  const seen = new Set(checkIns.flatMap(({ symptoms }) => symptoms.map((s) => s.symptom)));
  for (const symptom of seen)
    for (const [foodId, { name, dates }] of foods) {
      const found = compare(symptom, dates, days, symptomsOn);
      if (!found) continue;
      const finding: FoodFinding = {
        kind: 'food_symptom',
        foodId,
        foodName: name,
        symptom,
        comparable: found.comparable,
        evidence: found.evidence,
      };
      // At most one food per symptom, and one that can't be compared.
      const key = `${symptom} ${found.comparable}`;
      const old = best.get(key);
      if (!old || found.score > old.score + EPSILON) best.set(key, { finding, score: found.score });
    }
  return [...best.values()].map(({ finding }) => finding);
}

function compare(
  symptom: Symptom,
  eatenOn: ReadonlySet<string>,
  days: readonly string[],
  symptomsOn: ReadonlyMap<string, ReadonlySet<Symptom>>,
) {
  const had = (date: string) => symptomsOn.get(date)?.has(symptom) ?? false;
  const withFood = days.filter((date) => eatenOn.has(date));
  const without = days.filter((date) => !eatenOn.has(date) && !eatenOn.has(addDays(date, -1)));
  const symptomWith = withFood.filter((date) => had(date) || had(addDays(date, 1))).length;
  const symptomWithout = without.filter(
    (date) => had(date) || (!eatenOn.has(addDays(date, 1)) && had(addDays(date, 1))),
  ).length;
  const evidence = {
    daysWith: withFood.length,
    symptomWith,
    daysWithout: without.length,
    symptomWithout,
  };

  if (withFood.length < MIN_DAYS) return null;
  const shareWith = symptomWith / withFood.length;
  if (shareWith < MIN_SHARE_WITH - EPSILON) return null;
  if (withFood.length / days.length > ALMOST_EVERY_DAY + EPSILON) {
    return { comparable: false, evidence, score: withFood.length };
  }
  if (without.length < MIN_DAYS) return null;
  const shareWithout = symptomWithout / without.length;
  const difference = shareWith - shareWithout;
  if (shareWithout > shareWith / 2 + EPSILON || difference < MIN_DIFFERENCE - EPSILON) return null;
  return { comparable: true, evidence, score: difference };
}

/** FR-5.15: days with the symptom in the 28 days before the try and during it, side by side. */
export function tryResult(
  watched: Pick<WatchedFood, 'foodId' | 'symptom' | 'startedOn' | 'tryUntil'>,
  eaten: readonly EatenFood[],
  checkIns: readonly CheckIn[],
  today: string,
): WatchedFood['result'] {
  const { foodId, symptom, startedOn, tryUntil } = watched;
  if (today <= tryUntil) return null;
  const count = (from: string, to: string) => {
    const days = checkIns.filter(({ date }) => date >= from && date <= to);
    const withSymptom = days.filter((day) => day.symptoms.some((s) => s.symptom === symptom));
    return { days: days.length, withSymptom: withSymptom.length };
  };
  const ate = eaten.filter(
    (food) => food.foodId === foodId && food.date >= startedOn && food.date <= tryUntil,
  );
  return {
    before: count(addDays(startedOn, -PATTERN_DAYS), addDays(startedOn, -1)),
    during: count(startedOn, tryUntil),
    daysEaten: new Set(ate.map(({ date }) => date)).size,
  };
}

// ---- 3.2 Exercise → pain -------------------------------------------------------------------

const LAST_SESSIONS = 3;
const MIN_PAIN_SESSIONS = 2;
const STRONG_PAIN = 7;
const PAIN_AFTER_SWAP = 2;

/** `swaps`: the exercise swaps the user approved lately, for FR-5.16. Worst findings first. */
export function painPatterns(
  workouts: readonly Workout[],
  checkIns: readonly CheckIn[],
  exercises: readonly Exercise[],
  swaps: readonly { bodyPart: string; appliedOn: string }[],
): PainFinding[] {
  const painsOn = new Map(checkIns.map(({ date, pains }) => [date, pains]));
  const newestFirst = workouts
    .filter(({ finishedAt }) => finishedAt !== null)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const stayedAfterSwap = (bodyPart: string) =>
    swaps.some(
      (swap) =>
        swap.bodyPart === bodyPart &&
        checkIns.filter(
          ({ date, pains }) =>
            date > swap.appliedOn && pains.some((pain) => pain.bodyPart === bodyPart),
        ).length >= PAIN_AFTER_SWAP,
    );

  const found = exercises.flatMap(({ id, jointTags }) => {
    const last = newestFirst
      .filter(({ sets }) => sets.some(({ exerciseId }) => exerciseId === id))
      .slice(0, LAST_SESSIONS);
    return jointTags.flatMap((bodyPart) => {
      const levels = last.flatMap(({ date }) => {
        const pains = [...(painsOn.get(date) ?? []), ...(painsOn.get(addDays(date, 1)) ?? [])];
        const here = pains.filter((pain) => pain.bodyPart === bodyPart).map(({ level }) => level);
        return here.length > 0 ? [Math.max(...here)] : [];
      });
      if (levels.length === 0) return [];
      const level = Math.max(...levels);
      // Once is enough for strong pain: T5-5.
      if (levels.length < MIN_PAIN_SESSIONS && level < STRONG_PAIN) return [];
      const finding: PainFinding = {
        kind: 'exercise_pain',
        exerciseId: id,
        bodyPart,
        seeProfessional: level >= STRONG_PAIN || stayedAfterSwap(bodyPart),
        evidence: { sessions: last.length, painSessions: levels.length },
      };
      return [{ finding, level }];
    });
  });
  // A body part that needs a professional gets no swaps at all, also not of other exercises.
  const professional = new Set(
    found.filter(({ finding }) => finding.seeProfessional).map(({ finding }) => finding.bodyPart),
  );
  return found
    .sort(
      (a, b) =>
        b.finding.evidence.painSessions - a.finding.evidence.painSessions || b.level - a.level,
    )
    .map(({ finding }) => ({
      ...finding,
      seeProfessional: professional.has(finding.bodyPart),
    }));
}

/** The big leg muscles can stand in for each other: nearly every quad exercise loads the knee. */
const LEGS: readonly string[] = ['quads', 'hamstrings', 'glutes'];

/** May this exercise replace the other one in this plan? Used to propose and again to approve. */
export function canSwap(
  from: Exercise,
  to: Exercise,
  bodyPart: string,
  equipment: Equipment,
  plan: Plan,
): boolean {
  const days = plan.days.filter((day) => day.exercises.some((e) => e.exerciseId === from.id));
  return (
    days.length > 0 &&
    !to.isCustom && // the user's own exercises don't say which joints they load
    !to.isHidden &&
    to.equipmentLevels.includes(equipment) &&
    !to.jointTags.some((joint) => joint === bodyPart) &&
    // Reps stay reps and seconds stay seconds.
    (to.type === 'timed') === (from.type === 'timed') &&
    (to.primaryMuscle === from.primaryMuscle ||
      (LEGS.includes(to.primaryMuscle) && LEGS.includes(from.primaryMuscle))) &&
    !days.some((day) => day.exercises.some((e) => e.exerciseId === to.id))
  );
}

export function swapFor(
  finding: PainFinding,
  exercises: readonly Exercise[],
  equipment: Equipment | null,
  plan: Plan | null,
): Swap | null {
  const from = exercises.find(({ id }) => id === finding.exerciseId);
  if (finding.seeProfessional || !from || !equipment || !plan) return null;
  /** The same muscle first (P5-D-2), then the same kind of weight. */
  const rank = (to: Exercise) =>
    (to.primaryMuscle === from.primaryMuscle ? 0 : 2) + (to.loadType === from.loadType ? 0 : 1);
  const [to] = exercises
    .filter((exercise) => canSwap(from, exercise, finding.bodyPart, equipment, plan))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  if (!to) return null;
  return {
    type: 'swap_exercise',
    fromExerciseId: from.id,
    toExerciseId: to.id,
    bodyPart: finding.bodyPart,
    evidence: finding.evidence,
  };
}

// ---- 3.3 Calorie target --------------------------------------------------------------------

export const CALORIE_DAYS = 21;
const MIN_LOGGED_SHARE = 0.8;
const INTAKE_WITHIN = 0.1;
const FLAT_KG = 0.2;
const FAST_LOSS_A_WEEK = 0.01;
/** With fewer the trend is flat because nobody stepped on the scale (P5-D-8). */
const MIN_WEIGH_INS = 10;
/** A target that moved more than this wasn't followed for 21 days. */
const SAME_TARGET_KCAL = 50;

export interface CalorieFacts {
  goal: Goal;
  ageYears: number;
  /** Calories of each day with food logged; only the last 21 days up to yesterday count. */
  foodDays: readonly { date: string; kcal: number }[];
  weights: readonly DayWeight[];
  targetKcal: number;
  targetKcalBefore: number;
}

/** The safety limits of Phase 0 are checked by the caller. */
export function calorieProposal(facts: CalorieFacts, today: string): ProposedChange | null {
  const { goal, targetKcal } = facts;
  const from = addDays(today, -CALORIE_DAYS);
  const inPeriod = ({ date }: { date: string }) => date >= from && date < today;

  const foodDays = facts.foodDays.filter(inPeriod);
  if (foodDays.length / CALORIE_DAYS < MIN_LOGGED_SHARE) return null;
  if (Math.abs(targetKcal - facts.targetKcalBefore) > SAME_TARGET_KCAL) return null;
  const intake = average(foodDays.map(({ kcal }) => kcal));
  if (Math.abs(intake - targetKcal) > targetKcal * INTAKE_WITHIN) return null;

  if (facts.weights.filter(inPeriod).length < MIN_WEIGH_INS) return null;
  const trend = trendOf(facts.weights);
  const end = trendOn(trend, addDays(today, -1));
  const start = trendOn(trend, from) ?? trend.find(inPeriod)?.weightKg ?? null;
  if (end === null || start === null) return null;
  const change = end - start;
  const flat = Math.abs(change) < FLAT_KG - EPSILON;
  const weeklyLoss = -change / (CALORIE_DAYS / 7);

  let step = 0;
  // Nobody under 18 is told to eat less (P5-D-8).
  if (goal === 'lose' && flat && facts.ageYears >= 18) step = -100;
  if (goal === 'lose' && weeklyLoss > end * FAST_LOSS_A_WEEK) step = 150;
  if (goal === 'gain' && flat) step = 100;
  if (step === 0) return null;
  return {
    type: 'adjust_calories',
    fromKcal: targetKcal,
    toKcal: targetKcal + step,
    evidence: {
      goal,
      trendChangeKg: Math.round(change * 10) / 10 || 0, // never -0
      daysLogged: foodDays.length,
    },
  };
}

// ---- 3.4 Lighter week ----------------------------------------------------------------------

const LOW = 2;
const MIN_LOW_SESSIONS = 2;
const ENERGY_DAYS = 7;
const MIN_ENERGY_CHECK_INS = 3;

export function lighterWeekProposal(
  workouts: readonly Workout[],
  checkIns: readonly CheckIn[],
  plan: Plan | null,
  today: string,
): ProposedChange | null {
  if (!plan || (plan.lightUntil !== null && plan.lightUntil >= today)) return null;
  const last = workouts
    .filter(({ finishedAt }) => finishedAt !== null)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, LAST_SESSIONS);
  const hardSessions = last.filter(({ feel }) => feel !== null && feel <= LOW).length;
  const energies = checkIns
    .filter(({ date }) => date > addDays(today, -ENERGY_DAYS) && date <= today)
    .map(({ energy }) => energy);
  if (hardSessions < MIN_LOW_SESSIONS || energies.length < MIN_ENERGY_CHECK_INS) return null;
  const averageEnergy = average(energies);
  if (averageEnergy > LOW) return null;
  return {
    type: 'lighter_week',
    evidence: {
      sessions: last.length,
      hardSessions,
      averageEnergy: Math.round(averageEnergy * 10) / 10,
    },
  };
}

// ---- Which one is proposed today (FR-5.9) --------------------------------------------------

export const MAX_OPEN = 3;

/** Two proposals with the same key are about the same thing. */
export function keyOf(change: ProposedChange): string {
  if (change.type === 'swap_exercise') return `swap_exercise ${change.fromExerciseId}`;
  if (change.type === 'watch_food') return `watch_food ${change.foodId}`;
  return change.type;
}

/** The first candidate that is allowed. Candidates come in order of importance. */
export function chooseProposal(
  candidates: readonly ProposedChange[],
  types: readonly ProposalType[],
  openCount: number,
  /** Keys that are open now or were decided in the last 30 days. */
  quietKeys: ReadonlySet<string>,
): ProposedChange | null {
  if (openCount >= MAX_OPEN) return null;
  return (
    candidates.find((change) => types.includes(change.type) && !quietKeys.has(keyOf(change))) ??
    null
  );
}

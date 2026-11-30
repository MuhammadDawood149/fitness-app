import { describe, expect, it } from 'vitest';
import {
  activityLevelSchema,
  equipmentSchema,
  experienceSchema,
  goalSchema,
  paceSchema,
  planChoiceSchema,
  sexSchema,
  unitSystemSchema,
} from './enums.ts';

// These lists must match SRS section 5 exactly; the database uses the same names.
describe('enums match SRS section 5', () => {
  it.each([
    ['sex', sexSchema.options, ['male', 'female', 'prefer_not_to_say']],
    ['unit_system', unitSystemSchema.options, ['metric', 'imperial']],
    [
      'activity_level',
      activityLevelSchema.options,
      ['sedentary', 'light', 'moderate', 'very_active', 'extra_active'],
    ],
    ['goal', goalSchema.options, ['lose', 'maintain', 'gain']],
    ['pace', paceSchema.options, ['slow', 'steady']],
    ['experience', experienceSchema.options, ['beginner', 'intermediate', 'advanced']],
    ['equipment', equipmentSchema.options, ['full_gym', 'home_dumbbells', 'bodyweight']],
    ['plan_choice', planChoiceSchema.options, ['template', 'suggest']],
  ])('%s', (_name, actual, expected) => {
    expect(actual).toEqual(expected);
  });

  it('rejects a value that is not in the list', () => {
    expect(goalSchema.safeParse('bulk').success).toBe(false);
  });
});

// The fixed lists of choices from SRS section 5 ("Enums").
// The database enums (milestone 3) use exactly these names, so app, backend and database agree.
import { z } from 'zod';

/** Body type used only by the calorie formula (FR-0.8). */
export const sexSchema = z.enum(['male', 'female', 'prefer_not_to_say']);
export type Sex = z.infer<typeof sexSchema>;

/** Which units the user sees. Values are always stored in metric (FR-0.10). */
export const unitSystemSchema = z.enum(['metric', 'imperial']);
export type UnitSystem = z.infer<typeof unitSystemSchema>;

/** The 5 activity levels (FR-0.11), from "mostly sitting" to "extremely active". */
export const activityLevelSchema = z.enum([
  'sedentary',
  'light',
  'moderate',
  'very_active',
  'extra_active',
]);
export type ActivityLevel = z.infer<typeof activityLevelSchema>;

/** FR-0.12 */
export const goalSchema = z.enum(['lose', 'maintain', 'gain']);
export type Goal = z.infer<typeof goalSchema>;

/** FR-0.12: slow = 0.25 kg a week, steady = 0.5 kg a week. Only for lose or gain. */
export const paceSchema = z.enum(['slow', 'steady']);
export type Pace = z.infer<typeof paceSchema>;

/** FR-0.19 */
export const experienceSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type Experience = z.infer<typeof experienceSchema>;

/** FR-0.19 */
export const equipmentSchema = z.enum(['full_gym', 'home_dumbbells', 'bodyweight']);
export type Equipment = z.infer<typeof equipmentSchema>;

/** FR-0.20: "I'll pick a template myself" or "Suggest one for me". */
export const planChoiceSchema = z.enum(['template', 'suggest']);
export type PlanChoice = z.infer<typeof planChoiceSchema>;

/** What Home shows of the weight (FR-3.4). */
/** The language of the app (FR-7.1). */
export const languages = ['en', 'ur'] as const;
export const languageSchema = z.enum(languages);
export type Language = z.infer<typeof languageSchema>;

export const weightDisplays = ['number', 'trend', 'hidden'] as const;
export const weightDisplaySchema = z.enum(weightDisplays);
export type WeightDisplay = z.infer<typeof weightDisplaySchema>;

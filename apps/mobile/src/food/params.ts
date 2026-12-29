// The day and meal a food screen works on, passed in its address.
import { useLocalSearchParams } from 'expo-router';
import { isoDateSchema, mealSchema } from '@easyfit/shared';
import type { Meal } from '@easyfit/shared';
import { localToday } from '@/lib/dates';

export function useMealParams(): { date: string; meal: Meal } {
  const { date, meal } = useLocalSearchParams<{ date?: string; meal?: string }>();
  const readDate = isoDateSchema.safeParse(date);
  const readMeal = mealSchema.safeParse(meal);
  return {
    date: readDate.success ? readDate.data : localToday(),
    meal: readMeal.success ? readMeal.data : 'snacks',
  };
}

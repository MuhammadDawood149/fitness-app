// A ready-made system food for tests.
import type { SystemFoodRequest } from '@easyfit/shared';

export const BIRYANI_ID = '11111111-1111-4111-8111-111111111111';
export const PLATE_ID = '22222222-2222-4222-8222-222222222222';

/** 160 kcal per 100 g; the default serving is a 300 g plate, so 480 kcal. */
export const biryani: SystemFoodRequest = {
  name: 'Chicken biryani',
  aliases: [],
  per100g: { kcal: 160, proteinG: 8, carbsG: 20, fatG: 5 },
  fibreG: null,
  sugarG: null,
  sodiumMg: null,
  source: 'test',
  isEstimate: true,
  isHidden: false,
  servings: [{ id: PLATE_ID, name: '1 plate', grams: 300, isDefault: true }],
};

import { describe, expect, it } from 'vitest';
import { targetsPreviewResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';

function setup() {
  const fake = createFakeDeps();
  const user = fake.addUser('token-a');
  const app = createApp(fake.deps);
  const preview = (body: object) =>
    call(app, 'POST', '/targets/preview', { token: 'token-a', body: { today: TODAY, ...body } });
  return { preview, data: () => fake.dataFor(user.id) };
}

/** T-6: male, 22, 175 cm, 80 kg, moderately active, lose steady. */
const workedExample = {
  sex: 'male',
  dateOfBirth: '2004-01-01',
  heightCm: 175,
  weightKg: 80,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
};

describe('POST /targets/preview (FR-0.15)', () => {
  it('T-6: the worked example gives 2,220 kcal, 160 g protein, 62 g fat, 256 g carbs', async () => {
    const { preview } = setup();
    const res = await preview(workedExample);

    expect(res.status).toBe(200);
    expect(targetsPreviewResponseSchema.parse(res.body)).toEqual({
      kcal: 2220,
      proteinG: 160,
      fatG: 62,
      carbsG: 256,
      tdee: 2773,
      limitApplied: null,
      lessPrecise: false,
    });
  });

  it('T-7: female, 30, 155 cm, 45 kg, mostly sitting, lose steady gives 1,200 with the minimum note', async () => {
    const { preview } = setup();
    const res = await preview({
      sex: 'female',
      dateOfBirth: '1996-06-01',
      heightCm: 155,
      weightKg: 45,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'steady',
    });
    expect(res.body).toMatchObject({ kcal: 1200, limitApplied: 'MINIMUM' });
  });

  it('marks "prefer not to say" as less precise', async () => {
    const { preview } = setup();
    const res = await preview({ ...workedExample, sex: 'prefer_not_to_say' });
    expect(res.body.lessPrecise).toBe(true);
  });

  it('saves nothing', async () => {
    const { preview, data } = setup();
    await preview(workedExample);
    expect(data()).toEqual({ profile: null, weights: [], targets: [], gym: null });
  });

  it('refuses an under-16 date of birth', async () => {
    const { preview } = setup();
    const res = await preview({ ...workedExample, dateOfBirth: '2011-01-01' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('UNDER_16');
  });

  it('refuses a pace with maintain, naming the field', async () => {
    const { preview } = setup();
    const res = await preview({ ...workedExample, goal: 'maintain' });
    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('pace');
  });
});

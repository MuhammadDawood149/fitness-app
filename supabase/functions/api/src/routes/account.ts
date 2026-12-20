// Gym answers after onboarding (FR-0.18 to FR-0.21) and deleting the account (FR-0.24).
import {
  deleteAccountRequestSchema,
  gymPreferencesRequestSchema,
  type GymPreferencesRequest,
} from '@easyfit/shared';
import type { GymRow } from '../deps.ts';
import type { App } from '../env.ts';
import { readBody } from '../validate.ts';
import { finishedProfile } from './profile.ts';

function toGymRow(body: GymPreferencesRequest): GymRow {
  if (!body.trains) {
    return {
      trains: false,
      daysPerWeek: null,
      experience: null,
      equipment: null,
      planChoice: null,
      limitsNote: null,
    };
  }
  return {
    trains: true,
    daysPerWeek: body.daysPerWeek,
    experience: body.experience,
    equipment: body.equipment,
    planChoice: body.planChoice,
    limitsNote: body.limitsNote || null,
  };
}

export function accountRoutes(app: App) {
  // PUT /gym-preferences – all gym answers at once; "yes" needs every detail (D-28).
  app.put('/gym-preferences', async (c) => {
    const body = await readBody(c, gymPreferencesRequestSchema);
    await finishedProfile(c.var.store);
    const gym = toGymRow(body);
    await c.var.store.saveGym(gym);
    return c.json({ gym });
  });

  // DELETE /account – after the user types DELETE, removes their sign-in; the database removes
  // every row they own (ON DELETE CASCADE, FR-0.24, T-13). Allowed at any point, even mid-onboarding.
  app.delete('/account', async (c) => {
    await readBody(c, deleteAccountRequestSchema);
    await c.var.deps.admin.deleteUser(c.var.user.id);
    return c.json({ deleted: true as const });
  });
}

// The real ProgressStore. Like supabase-store.ts, it always acts as the signed-in user, so RLS
// decides which rows are reachable (NFR-3.6).
import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays } from '@easyfit/shared';
import type { CheckIn, DayWeight, Pain } from '@easyfit/shared';
import { check } from '../check.ts';
import { sumDays, type ProgressStore } from './progress-store.ts';

const CHECK_IN_COLUMNS =
  'check_date, energy, sleep_hours, sleep_quality, mood, note, ' +
  'check_in_symptoms(symptom, severity), ' +
  'check_in_pain(body_part, side, level, during_workout, session_id)';

interface CheckInDb {
  check_date: string;
  energy: number;
  sleep_hours: number;
  sleep_quality: number;
  mood: number;
  note: string | null;
  check_in_symptoms: CheckIn['symptoms'];
  check_in_pain: {
    body_part: Pain['bodyPart'];
    side: Pain['side'];
    level: number;
    during_workout: boolean;
    session_id: string | null;
  }[];
}

const checkInFromDb = (row: CheckInDb): CheckIn => ({
  date: row.check_date,
  energy: row.energy,
  sleepHours: Number(row.sleep_hours),
  sleepQuality: row.sleep_quality,
  mood: row.mood,
  note: row.note,
  symptoms: row.check_in_symptoms,
  pains: row.check_in_pain.map((pain) => ({
    bodyPart: pain.body_part,
    side: pain.side,
    level: pain.level,
    duringWorkout: pain.during_workout,
    sessionId: pain.session_id,
  })),
});

interface MeasurementDb {
  measured_on: string;
  waist_cm: number | null;
  hips_cm: number | null;
  chest_cm: number | null;
  neck_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
}

const MEASUREMENT_COLUMNS = 'measured_on, waist_cm, hips_cm, chest_cm, neck_cm, arm_cm, thigh_cm';
const cm = (value: number | null) => (value === null ? null : Number(value));

export function supabaseProgressStore(db: SupabaseClient, userId: string): ProgressStore {
  return {
    async allWeights() {
      return check(await db.rpc('all_weights')) as DayWeight[];
    },

    async saveCheckIn(checkIn) {
      check(
        await db.rpc('save_check_in', {
          p_date: checkIn.date,
          p_check_in: {
            energy: checkIn.energy,
            sleep_hours: checkIn.sleepHours,
            sleep_quality: checkIn.sleepQuality,
            mood: checkIn.mood,
            note: checkIn.note,
          },
          p_symptoms: checkIn.symptoms,
          p_pains: checkIn.pains.map((pain) => ({
            body_part: pain.bodyPart,
            side: pain.side,
            level: pain.level,
            during_workout: pain.duringWorkout,
            session_id: pain.sessionId,
          })),
        }),
      );
    },

    async checkInsBetween(from, to) {
      const rows = check(
        await db
          .from('check_ins')
          .select(CHECK_IN_COLUMNS)
          .eq('user_id', userId)
          .gte('check_date', from)
          .lte('check_date', to)
          .order('check_date', { ascending: false }),
      ) as unknown as CheckInDb[];
      return rows.map(checkInFromDb);
    },

    async latestCheckIns(onOrBefore, limit) {
      const rows = check(
        await db
          .from('check_ins')
          .select(CHECK_IN_COLUMNS)
          .eq('user_id', userId)
          .lte('check_date', onOrBefore)
          .order('check_date', { ascending: false })
          .limit(limit),
      ) as unknown as CheckInDb[];
      return rows.map(checkInFromDb);
    },

    async measurements(limit) {
      const rows = check(
        await db
          .from('measurements')
          .select(MEASUREMENT_COLUMNS)
          .eq('user_id', userId)
          .order('measured_on', { ascending: false })
          .limit(limit),
      ) as MeasurementDb[];
      return rows.map((row) => ({
        date: row.measured_on,
        waist: cm(row.waist_cm),
        hips: cm(row.hips_cm),
        chest: cm(row.chest_cm),
        neck: cm(row.neck_cm),
        arm: cm(row.arm_cm),
        thigh: cm(row.thigh_cm),
      }));
    },

    async saveMeasurement(measurement) {
      const row: MeasurementDb = {
        measured_on: measurement.date,
        waist_cm: measurement.waist,
        hips_cm: measurement.hips,
        chest_cm: measurement.chest,
        neck_cm: measurement.neck,
        arm_cm: measurement.arm,
        thigh_cm: measurement.thigh,
      };
      check(
        await db
          .from('measurements')
          .upsert({ user_id: userId, ...row }, { onConflict: 'user_id,measured_on' }),
      );
    },

    async latestWater(onOrBefore) {
      const row = check(
        await db
          .from('water_logs')
          .select('log_date, glasses, goal_glasses')
          .eq('user_id', userId)
          .lte('log_date', onOrBefore)
          .order('log_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as { log_date: string; glasses: number; goal_glasses: number } | null;
      return row && { date: row.log_date, glasses: row.glasses, goalGlasses: row.goal_glasses };
    },

    async saveWater(date, water) {
      check(
        await db.from('water_logs').upsert(
          {
            user_id: userId,
            log_date: date,
            glasses: water.glasses,
            goal_glasses: water.goalGlasses,
          },
          { onConflict: 'user_id,log_date' },
        ),
      );
    },

    async activeDays() {
      const days = check(await db.rpc('active_days')) as {
        food: string[];
        check_in: string[];
        workout: string[];
      };
      return { food: days.food, checkIn: days.check_in, workout: days.workout };
    },

    async foodDaysBetween(from, to) {
      const rows = check(
        await db
          .from('log_entries')
          .select('log_date, kcal, protein_g')
          .eq('user_id', userId)
          .is('deleted_at', null)
          .gte('log_date', from)
          .lte('log_date', to),
      ) as { log_date: string; kcal: number; protein_g: number }[];
      return sumDays(
        rows.map((row) => ({
          date: row.log_date,
          kcal: row.kcal,
          proteinG: Number(row.protein_g),
        })),
      );
    },

    async planOn(date) {
      const dayAfter = `${addDays(date, 1)}T00:00:00Z`;
      const row = check(
        await db
          .from('plans')
          .select('created_at, plan_days(weekday)')
          .eq('user_id', userId)
          .lt('created_at', dayAfter)
          .or(`archived_at.is.null,archived_at.gte.${dayAfter}`)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as { created_at: string; plan_days: { weekday: number | null }[] } | null;
      return (
        row && {
          createdOn: row.created_at.slice(0, 10),
          weekdays: row.plan_days.map((day) => day.weekday),
        }
      );
    },
  };
}

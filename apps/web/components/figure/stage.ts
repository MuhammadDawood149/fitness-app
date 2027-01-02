// What the 3D figure does in each part of the page. The parts say it here; draw.ts draws it.
import type { PoseName } from '../../../mobile/src/body/poses';

export type Wish = {
  /** Radians; 0 looks at the visitor. */
  turn: number;
  pose: PoseName;
  /** Repeats the exercise slowly. */
  loop: boolean;
  barKg: number | null;
  /** 0 is empty, 1 is full. */
  liquid: number;
  /** How many metres must fit in the place on the page: more when the arms go up. */
  metres: number;
};

const STANDS: Wish = { turn: 0, pose: 'stand', loop: false, barKg: null, liquid: 0, metres: 1.9 };

export const wishes = {
  food: { ...STANDS, turn: -0.3 } as Wish,
  gym: { ...STANDS, turn: -0.6, pose: 'squat', loop: true, barKg: 60, metres: 2.35 } as Wish,
  trend: { ...STANDS, turn: 0.95 } as Wish,
  choice: { ...STANDS, turn: -0.15, metres: 2.35 } as Wish,
};
export type Place = keyof typeof wishes;
export const places = Object.keys(wishes) as Place[];

export function setWish(place: Place, part: Partial<Wish>) {
  wishes[place] = { ...wishes[place], ...part };
}

/** The figure stands still while the liquid moves, so a slow computer draws only one of them. */
export const wave = { moving: false };

export const isDark = () => {
  const chosen = document.documentElement.dataset.look;
  return chosen ? chosen === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};

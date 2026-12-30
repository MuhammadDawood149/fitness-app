// What the body should do. A screen says it with useBody(...); BodyStage draws it. There is only
// one body in the whole app, so it glides from one screen to the next.
import { useCallback, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import type { PoseName } from './poses';

/** Places are for a screen of 390 x 850 points, and are scaled for other screens. */
export const DESIGN_SCREEN = { width: 390, height: 850 };

export type BodyWish = {
  x: number;
  feetY: number;
  /** How many points tall one metre of the body is. */
  size: number;
  /** Radians; 0 looks at the user. */
  turn: number;
  pose?: PoseName;
  /** How far the exercise is: 0 at the start, 1 at the end. "loop" repeats it slowly. */
  amount?: number | 'loop';
  /** 0 is empty, 1 full; leave it out for no liquid. */
  liquid?: number;
  /** The weight on the bar, for an exercise. */
  barKg?: number;
  /** Shows only the part above this height (metres). */
  cutBelow?: number;
  /** Shows a tall person taller than a short one; otherwise everyone is drawn the same size. */
  realHeight?: boolean;
  /** Shows the body in slices. */
  slices?: boolean;
};

/** woman: 1 is a woman, 0 a man, and 0.5 in between for "prefer not to say". */
export type Person = { heightCm: number; weightKg: number; woman: number };

type StageState = { wish: BodyWish | null; person: Person; failed: boolean; held: boolean };

let state: StageState = {
  wish: null,
  person: { heightCm: 165, weightKg: 62, woman: 1 },
  failed: false,
  held: false,
};
const listeners = new Set<() => void>();

function change(part: Partial<StageState>) {
  state = { ...state, ...part };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getStage = () => state;
export const useStage = () => useSyncExternalStore(subscribe, getStage);

/** Makes the body look like the user. */
export const setPerson = (part: Partial<Person>) =>
  change({ person: { ...state.person, ...part } });
/** The phone can't draw the body: the app then works without it. */
export const bodyFailed = () => change({ failed: true });

/** Stops the body for a moment, while something else needs the graphics chip. */
export const holdBody = (held: boolean) => change({ held });

/**
 * Shows the body behind this screen, while the screen is open. Keep the wish in a constant or
 * useMemo, so it only changes when something is really different.
 */
export function useBody(wish: BodyWish | null) {
  useFocusEffect(
    useCallback(() => {
      change({ wish });
      return () => {
        // The next screen may already have asked for something else.
        if (state.wish === wish) change({ wish: null });
      };
    }, [wish]),
  );
}

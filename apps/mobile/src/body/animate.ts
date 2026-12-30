// Turns a wish ("stand here, half full") into one picture after another.
import { Springs } from './motion';
import { between, platesFor, poseOf, settle, weightLook, type Pose } from './poses';
import type { BodyRenderer } from './renderer';
import { DESIGN_SCREEN, type BodyWish, type Person } from './stage';
import { clamp } from './vectors';
import { getLook } from '@/theme';

const MODEL_HEIGHT_CM = 175;
/** The places in the design were made for a person of 165 cm. */
const SAME_HEIGHT = 165 / MODEL_HEIGHT_CM;
/** Just under the feet, so no liquid shows. */
const EMPTY = -0.06;
const BAR_AWAY = 9;

export type Screen = { width: number; height: number };

function goalFor(wish: BodyWish, person: Person, screen: Screen) {
  const wide = screen.width / DESIGN_SCREEN.width;
  const tall = screen.height / DESIGN_SCREEN.height;
  const height = person.heightCm / MODEL_HEIGHT_CM;
  return {
    x: wish.x * wide,
    feetY: wish.feetY * tall,
    scale: (wish.size * Math.min(wide, tall)) / (wish.realHeight ? 1 : height / SAME_HEIGHT),
    turn: wish.turn,
    height,
    weight: weightLook(person.heightCm, person.weightKg),
    woman: person.woman,
    liquid: wish.liquid === undefined ? EMPTY : clamp(wish.liquid, 0, 1.02),
    cutBelow: wish.cutBelow ?? 0,
    slices: wish.slices ? 0.085 : 0,
    bar: wish.barKg === undefined ? 1 : 0,
  };
}

export function createAnimation(renderer: BodyRenderer, screen: Screen) {
  let springs: Springs<ReturnType<typeof goalFor>> | null = null;
  let poseNow: Pose | null = null;
  let splash = 0;

  /** Draws the next picture. Returns false when everything stands still. */
  return (wish: BodyWish, person: Person, seconds: number, dt: number, calm: boolean): boolean => {
    const goal = goalFor(wish, person, screen);
    springs ??= new Springs(goal);
    springs.step(goal, dt, calm);
    const { now, speed } = springs;
    if (goal.bar === 1) now.bar = 1; // the bar leaves with its screen
    splash = Math.max(
      clamp(Math.abs(speed.liquid ?? 0) * 7 + Math.abs(speed.x ?? 0) / 260),
      splash * Math.exp(-1.6 * dt),
    );

    renderer.setShape(clamp(now.weight, -0.35, 1.25), clamp(now.woman));
    const body = renderer.measures();
    const loop = wish.amount === 'loop';
    const amount = loop
      ? calm
        ? 0
        : 0.5 - 0.5 * Math.cos(seconds * 1.7)
      : Number(wish.amount ?? 0);
    const wanted = poseOf(wish.pose ?? 'stand', amount, body, now.weight);
    if (!calm && (wish.pose ?? 'stand') === 'stand') {
      const breath = Math.sin(seconds * 1.5);
      wanted.breath = 0.01 * breath;
      wanted.hips.lean += 0.006 * breath;
    }
    const settled = settle(wanted, body.hip);
    poseNow = poseNow && !calm ? between(poseNow, settled, 1 - Math.exp(-13 * dt)) : settled;

    renderer.draw(
      poseNow,
      {
        plates: platesFor(wish.barKg ?? 0),
        barLift: now.bar > 0.97 ? BAR_AWAY : now.bar * 1.1,
        drop: null,
      },
      {
        x: now.x,
        feetY: now.feetY,
        scale: now.scale,
        turn: now.turn,
        height: now.height,
        woman: now.woman,
        liquid: now.liquid,
        splash,
        night: getLook() === 'dark' ? 1 : 0,
        cutBelow: now.cutBelow,
        slices: Math.max(now.slices, 0),
        spot: { at: [0, 0, 0], size: 0 },
      },
      seconds,
    );
    return !calm || !springs.atRest(goal);
  };
}

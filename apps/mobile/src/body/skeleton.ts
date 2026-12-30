// Bends the skeleton into a pose. The result is one row of numbers per bone (its turn and place),
// which the graphics chip uses to move the skin.
import type { Pose } from './poses';
import {
  add,
  combine,
  cross,
  distance,
  dot,
  length,
  NO_TURN,
  sub,
  times,
  turnAround,
  turnBetween,
  turned,
  unit,
  type Turn,
  type Vec,
} from './vectors';

/** Not part of the body: the bar, three pairs of plates, and the falling drop. */
export const EXTRA_BONES = 5;
const NUMBERS_PER_BONE = 12;
const FORWARD: Vec = [0, 0, 1];
const SIDEWAYS: Vec = [1, 0, 0];

export type Extras = {
  /** Sizes of the plates on each side; empty means no plates. */
  plates: number[];
  /** How far the bar is above the hands; it flies away when an exercise ends. */
  barLift: number;
  /** The falling drop: its height and depth, or null. */
  drop: [number, number] | null;
};

/** Two bones that reach for a target: gives the elbow (or knee), and the hand (or foot). */
export function reach(from: Vec, target: Vec, side: Vec, upper: number, lower: number): [Vec, Vec] {
  const way = sub(target, from);
  const d = Math.min(length(way), (upper + lower) * 0.998);
  const to = unit(way);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(upper * upper - along * along, 0));
  const outwards = unit(sub(side, times(to, dot(side, to))));
  const middle = add(add(from, times(to, along)), times(outwards, out));
  return [middle, add(from, times(to, d))];
}

export type Skeleton = {
  bones: Float32Array;
  /** Bends the body. Joints are the ones of this person's shape. */
  setPose: (pose: Pose, joints: Record<string, Vec>, extras: Extras) => void;
  /** Places one of the extra bones: 0 is the bar, 1 to 3 the plates, 4 the drop. */
  placeExtra: (extra: number, turn: Turn, at: Vec) => void;
};

export function createSkeleton(boneNames: string[]): Skeleton {
  const boneIndex = new Map(boneNames.map((name, i) => [name, i]));
  const bones = new Float32Array((boneNames.length + EXTRA_BONES) * NUMBERS_PER_BONE);

  /** Turns a bone around its joint, and moves that joint to a new place. */
  function put(bone: number, turn: Turn, at: Vec, joint: Vec) {
    const move = sub(at, turned(turn, joint));
    for (const row of [0, 1, 2] as const) {
      const start = bone * NUMBERS_PER_BONE + row * 4;
      bones[start] = turn[0][row];
      bones[start + 1] = turn[1][row];
      bones[start + 2] = turn[2][row];
      bones[start + 3] = move[row];
    }
  }

  function placeExtra(extra: number, turn: Turn, at: Vec) {
    put(boneNames.length + extra, turn, at, [0, 0, 0]);
  }

  function setPose(pose: Pose, joints: Record<string, Vec>, extras: Extras) {
    const joint = (name: string): Vec => joints[name] ?? [0, 0, 0];
    const set = (name: string, turn: Turn, at: Vec) =>
      put(boneIndex.get(name) ?? 0, turn, at, joint(name));

    // Hips. With the feet further apart, the hips sink a little so the feet stay on the floor.
    const hip = joint('thL');
    const hipCentre: Vec = [0, hip[1], hip[2]];
    const { down, back, lean } = pose.hips;
    const leanTurn = turnAround(SIDEWAYS, lean);
    const ankle = joint('ftL');
    const leg = distance(hip, joint('shL')) + distance(joint('shL'), ankle);
    const spread = pose.stance - hip[0];
    const hipHeight = ankle[1] + Math.sqrt(Math.max((leg * 0.996) ** 2 - spread ** 2, 0.01));
    const hips: Vec = [0, hipHeight - down, hipCentre[2] + back];
    const onHips = (p: Vec) => add(hips, turned(leanTurn, sub(p, hipCentre)));
    set('pelvis', leanTurn, onHips(joint('pelvis')));

    // Spine, neck and head: each straightens up a little, so the eyes keep looking ahead.
    const bend = (turn: Turn, angle: number) => combine(turn, turnAround(SIDEWAYS, angle));
    const follow = (name: string, parent: string, parentTurn: Turn, parentAt: Vec): Vec =>
      add(parentAt, turned(parentTurn, sub(joint(name), joint(parent))));
    const lowTurn = bend(leanTurn, -lean * 0.1);
    const low = onHips(joint('low'));
    set('low', lowTurn, low);
    const chestTurn = bend(lowTurn, -lean * 0.08 - pose.breath);
    const chest = follow('up', 'low', lowTurn, low);
    set('up', chestTurn, chest);
    const neckTurn = bend(chestTurn, -lean * 0.25 + pose.head * 0.4);
    const neck = follow('neck', 'up', chestTurn, chest);
    set('neck', neckTurn, neck);
    const headTurn = bend(neckTurn, -lean * 0.28 + pose.head * 0.6);
    set('head', headTurn, follow('head', 'neck', neckTurn, neck));

    let barAt: Vec = [0, 0, 0];
    for (const side of [1, -1]) {
      const S = side > 0 ? 'L' : 'R';
      const mirror = (p: Vec): Vec => [p[0] * side, p[1], p[2]];
      const here = (name: string) => joint(name + S);

      // Leg: the foot is on the floor, the knee points where the pose says.
      const kneeSide = mirror(pose.knee);
      const thigh = onHips(here('th'));
      const footTarget: Vec = [pose.stance * side, ankle[1], here('ft')[2]];
      const [knee, foot] = reach(
        thigh,
        footTarget,
        kneeSide,
        distance(here('th'), here('sh')),
        distance(here('sh'), here('ft')),
      );
      const legTurn = (a: Vec, b: Vec, from: Vec, to: Vec) =>
        turnBetween(sub(b, a), FORWARD, sub(to, from), kneeSide);
      set('th' + S, legTurn(here('th'), here('sh'), thigh, knee), thigh);
      set('sh' + S, legTurn(here('sh'), here('ft'), knee, foot), knee);
      set('ft' + S, turnAround([0, 1, 0], -side * pose.toes), foot);

      // Shoulder: lifts when the hand goes up.
      const inRoom = (d: Vec) => (pose.upright ? mirror(d) : turned(leanTurn, mirror(d)));
      const target = pose.upright ? mirror(pose.hand) : onHips(mirror(pose.hand));
      const elbowSide = inRoom(pose.elbow);
      const restShoulder = add(chest, turned(chestTurn, sub(here('ua'), joint('up'))));
      const lift = Math.max(0, unit(sub(target, restShoulder))[1] + 0.15) * 0.42 * side;
      const collarTurn = combine(chestTurn, turnAround(FORWARD, lift));
      const collar = add(chest, turned(chestTurn, sub(here('clav'), joint('up'))));
      set('clav' + S, collarTurn, collar);
      const shoulder = add(collar, turned(collarTurn, sub(here('ua'), here('clav'))));

      // Upper arm and forearm.
      const a = here('ua');
      const b = here('fa');
      const h = here('hand');
      const [elbow, wrist] = reach(shoulder, target, elbowSide, distance(a, b), distance(b, h));
      const restSide = sub(b, times(add(a, h), 0.5));
      const bent = sub(elbow, times(add(shoulder, wrist), 0.5));
      const armSide = dot(bent, elbowSide) > 0 && length(bent) > 0.004 ? bent : elbowSide;
      const upperTurn = turnBetween(sub(b, a), restSide, sub(elbow, shoulder), armSide);
      const foreTurn = turnBetween(sub(h, b), restSide, sub(wrist, elbow), armSide);
      set('ua' + S, upperTurn, shoulder);
      set('fa' + S, foreTurn, elbow);

      // Hand.
      const knuckle = here('f31');
      const restFingers = sub(knuckle, h);
      const acrossKnuckles = sub(here('f21'), here('f51'));
      let restPalm = unit(cross(acrossKnuckles, restFingers));
      if (dot(restPalm, [-side, -1, 0]) < 0) restPalm = times(restPalm, -1);
      const fingers = pose.fingers ? inRoom(pose.fingers) : sub(wrist, elbow);
      const handTurn = turnBetween(restFingers, restPalm, fingers, inRoom(pose.palm));
      set('hand' + S, handTurn, wrist);

      // The lower half of the forearm takes half of the hand's twist, like in a real arm.
      const twist = turnBetween(sub(h, b), restPalm, sub(wrist, elbow), turned(handTurn, restPalm));
      const halfway = add(unit(turned(foreTurn, restSide)), unit(turned(twist, restSide)));
      const twistTurn = turnBetween(sub(h, b), restSide, sub(wrist, elbow), halfway);
      set('fb' + S, twistTurn, add(elbow, turned(foreTurn, sub(here('fb'), b))));

      // Five fingers with three bones each. Finger 1 is the thumb.
      for (const f of [1, 2, 3, 4, 5]) {
        let parentTurn = handTurn;
        let parentAt = wrist;
        let parentJoint = h;
        for (const i of [1, 2, 3] as const) {
          const me = here(`f${f}${i}`);
          const next = i < 3 ? here(`f${f}${i + 1}`) : add(me, sub(me, here(`f${f}${i - 1}`)));
          const along = unit(sub(next, me));
          const thumb = f === 1;
          const curl = thumb ? { 1: 0.35, 2: 0.55, 3: 0.6 } : { 1: 1.25, 2: 1.45, 3: 0.8 };
          const angle = pose.grip * curl[i] + (thumb ? 0.05 : 0.1 + 0.03 * f);
          const inwards = thumb
            ? add(restPalm, times(unit(sub(here('f51'), here('f21'))), 0.9))
            : restPalm;
          const turn = combine(parentTurn, turnAround(unit(cross(along, inwards)), angle));
          const at = add(parentAt, turned(parentTurn, sub(me, parentJoint)));
          set(`f${f}${i}${S}`, turn, at);
          parentTurn = turn;
          parentAt = at;
          parentJoint = me;
        }
      }

      // The bar lies in the left hand, just in front of the palm.
      if (side > 0) {
        const inHand = add(
          times(unit(fingers), distance(knuckle, h) * 0.88),
          times(turned(handTurn, restPalm), 0.03),
        );
        barAt = add(wrist, inHand);
      }
    }

    const [barY, barZ] = pose.bar ?? [barAt[1], barAt[2]];
    const bar: Vec = [0, barY + extras.barLift, barZ];
    placeExtra(0, NO_TURN, bar);
    for (const i of [0, 1, 2]) {
      const size = extras.plates[i] ?? 0.001;
      placeExtra(i + 1, [SIDEWAYS, [0, size, 0], [0, 0, size]], bar);
    }
    const dropAt: Vec = extras.drop ? [0, extras.drop[0], extras.drop[1]] : [0, 9, 0];
    placeExtra(
      4,
      [
        [0.03, 0, 0],
        [0, 0.042, 0],
        [0, 0, 0.03],
      ],
      dropAt,
    );
  }

  return { bones, setPose, placeExtra };
}

/** A copy of the numbers of one extra bone, and putting them back. */
export function extraBoneNumbers(skeleton: Skeleton, extra: number): Float32Array {
  const start = skeleton.bones.length - (EXTRA_BONES - extra) * NUMBERS_PER_BONE;
  return skeleton.bones.subarray(start, start + NUMBERS_PER_BONE);
}

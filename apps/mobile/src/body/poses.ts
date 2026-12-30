// The poses: where the hips, hands and feet go. They are worked out from the body's own arm and
// leg lengths, so they fit everyone. "amount" is 0 at the start of the move and 1 at its end.
import { clamp, distance, mix, type Vec } from './vectors';

export type PoseName = 'stand' | 'press' | 'squat' | 'curl' | 'deadlift' | 'win';

/** What a pose needs to know about a body. */
export type Measures = {
  shoulder: Vec;
  hip: Vec;
  upperArm: number;
  forearm: number;
};

export type Pose = {
  /** How far the hips go down and back, and how far the chest leans forward (radians). */
  hips: { down: number; back: number; lean: number };
  /** Half the distance between the feet, how far the toes and knees point outwards. */
  stance: number;
  toes: number;
  knee: Vec;
  /** The left hand; the right one is its mirror image. */
  hand: Vec;
  /** The side the elbow points to. */
  elbow: Vec;
  /** The direction of the fingers (null: straight on from the forearm) and of the palm. */
  fingers: Vec | null;
  palm: Vec;
  /** 0 is an open hand, 1 a fist. */
  grip: number;
  /** Negative looks up. */
  head: number;
  breath: number;
  /** True when hand, elbow, fingers and palm don't lean with the chest. */
  upright: boolean;
  /** Where the bar lies, if not in the hands: height and depth on the body. */
  bar: [number, number] | null;
};

export function measuresOf(joints: Record<string, Vec>): Measures {
  const joint = (name: string): Vec => joints[name] ?? [0, 0, 0];
  return {
    shoulder: joint('uaL'),
    hip: joint('thL'),
    upperArm: distance(joint('uaL'), joint('faL')),
    forearm: distance(joint('faL'), joint('handL')),
  };
}

/** The wrist, for a hand that holds a bar at this point. */
function wristFor(bar: Vec, fingers: Vec, palm: Vec): Vec {
  const back = (i: 0 | 1 | 2) => bar[i] - fingers[i] * 0.088 - palm[i] * 0.03;
  return [back(0), back(1), back(2)];
}

export function poseOf(name: PoseName, amount: number, body: Measures, weight: number): Pose {
  const { shoulder, hip } = body;
  const arm = body.upperArm + body.forearm;
  const wide = Math.max(weight, -0.35);
  const stand: Pose = {
    hips: { down: 0, back: 0, lean: 0 },
    stance: 0.098,
    toes: 0.12,
    knee: [0.1, 0, 1],
    hand: [
      shoulder[0] + arm * (0.12 + 0.16 * wide),
      shoulder[1] - arm * 0.965,
      shoulder[2] + arm * 0.06,
    ],
    elbow: [0.35, 0, -1],
    fingers: null,
    palm: [-1, 0, -0.15],
    grip: 0.3,
    head: 0.02,
    breath: 0,
    upright: false,
    bar: null,
  };

  switch (name) {
    case 'stand':
      return stand;
    case 'press': {
      const fingers: Vec = [0, 1, -0.12];
      const palm: Vec = [0, 0.12, 1];
      const bar: Vec = [
        shoulder[0] + mix(0.075, 0.05, amount),
        mix(shoulder[1] + 0.055, shoulder[1] + arm * 0.93 + 0.1, amount),
        mix(shoulder[2] + 0.17, shoulder[2] + 0.02, amount),
      ];
      const hand = wristFor(bar, fingers, palm);
      return { ...stand, hand, elbow: [0.55, -0.8, 0.25], fingers, palm, grip: 1, stance: 0.15 };
    }
    case 'squat': {
      const fingers: Vec = [-0.15, 1, -0.1];
      const palm: Vec = [0, 0.1, 1];
      const bar: [number, number] = [shoulder[1] + 0.055, shoulder[2] - 0.095];
      return {
        ...stand,
        hips: { down: 0.43 * amount, back: -0.23 * amount, lean: 0.6 * amount },
        stance: 0.21,
        toes: 0.45,
        knee: [0.42, 0, 1],
        hand: wristFor([shoulder[0] + 0.13, ...bar], fingers, palm),
        elbow: [0.25, -1, -0.45],
        fingers,
        palm,
        grip: 1,
        bar,
      };
    }
    case 'curl': {
      const angle = mix(0.38, 2.25, amount);
      const fingers: Vec = [0, -Math.cos(angle), Math.sin(angle)];
      const elbowAt: Vec = [
        shoulder[0] + 0.035 + 0.05 * Math.max(wide, 0),
        shoulder[1] - body.upperArm * 0.985,
        shoulder[2] + 0.02,
      ];
      return {
        ...stand,
        hand: [
          elbowAt[0] - 0.02,
          elbowAt[1] + body.forearm * fingers[1],
          elbowAt[2] + body.forearm * fingers[2],
        ],
        elbow: [0.1, -0.2, -1],
        fingers,
        palm: [0, Math.sin(angle), Math.cos(angle)],
        grip: 1,
        stance: 0.13,
      };
    }
    case 'deadlift': {
      const hips = { down: 0.27 * amount, back: -0.27 * amount, lean: 1.1 * amount };
      // Where the shoulders are after leaning: the arms hang straight down from there.
      const [, y, z] = afterLean([0, shoulder[1], shoulder[2]], hips, hip);
      return {
        ...stand,
        hips,
        upright: true,
        hand: [
          shoulder[0] + 0.035,
          y - arm * 0.975,
          Math.max(z, shoulder[2] + 0.13 + 0.05 * Math.max(wide, 0)),
        ],
        elbow: [0.7, 0, -0.6],
        fingers: [0, -1, 0.02],
        palm: [0, 0, -1],
        grip: 1,
        stance: 0.15,
        toes: 0.15,
        knee: [0.2, 0, 1],
      };
    }
    case 'win':
      return {
        ...stand,
        hand: [shoulder[0] + arm * 0.42, shoulder[1] + arm * 0.86, shoulder[2] + 0.02],
        elbow: [0.6, -0.4, -0.4],
        fingers: [0.12, 1, 0],
        palm: [-0.2, 0, 1],
        grip: 1,
        head: -0.16,
        stance: 0.17,
      };
  }
}

/** Where a point of the chest is after the hips have moved and the chest leans. */
export function afterLean(point: Vec, hips: Pose['hips'], hip: Vec): Vec {
  const c = Math.cos(hips.lean);
  const s = Math.sin(hips.lean);
  const y = point[1] - hip[1];
  const z = point[2] - hip[2];
  return [point[0], hip[1] - hips.down + c * y - s * z, hip[2] + hips.back + s * y + c * z];
}

/** The pose between two others. Both must be "settled" (see settle). */
export function between(a: Pose, b: Pose, t: number): Pose {
  const n = (x: number, y: number) => mix(x, y, t);
  const v = (x: Vec, y: Vec): Vec => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])];
  return {
    hips: {
      down: n(a.hips.down, b.hips.down),
      back: n(a.hips.back, b.hips.back),
      lean: n(a.hips.lean, b.hips.lean),
    },
    stance: n(a.stance, b.stance),
    toes: n(a.toes, b.toes),
    knee: v(a.knee, b.knee),
    hand: v(a.hand, b.hand),
    elbow: v(a.elbow, b.elbow),
    fingers: a.fingers && b.fingers ? v(a.fingers, b.fingers) : b.fingers,
    palm: v(a.palm, b.palm),
    grip: n(a.grip, b.grip),
    head: n(a.head, b.head),
    breath: b.breath,
    upright: true,
    bar: b.bar,
  };
}

/**
 * Writes the hands and the bar as places in the room instead of on the chest, so two poses can be
 * mixed even when only one of them leans.
 */
export function settle(pose: Pose, hip: Vec): Pose {
  const bar = pose.bar && afterLean([0, ...pose.bar], pose.hips, hip);
  const settledBar: [number, number] | null = bar && [bar[1], bar[2]];
  const long: Vec = pose.fingers ?? [0.12, -1, 0.12];
  if (pose.upright) return { ...pose, fingers: long, bar: settledBar };
  const c = Math.cos(pose.hips.lean);
  const s = Math.sin(pose.hips.lean);
  const lean = (d: Vec): Vec => [d[0], c * d[1] - s * d[2], s * d[1] + c * d[2]];
  return {
    ...pose,
    hand: afterLean(pose.hand, pose.hips, hip),
    elbow: lean(pose.elbow),
    fingers: lean(long),
    palm: lean(pose.palm),
    upright: true,
    bar: settledBar,
  };
}

/** The bar plates (their size) on each side for a weight, at most three. The bar weighs 20 kg. */
export function platesFor(kg: number): number[] {
  const sizes: number[] = [];
  let left = (kg - 20) / 2;
  for (const [weight, size] of [
    [20, 0.2],
    [10, 0.17],
    [5, 0.135],
    [2.5, 0.1],
  ] as const) {
    while (left >= weight && sizes.length < 3) {
      sizes.push(size);
      left -= weight;
    }
  }
  return sizes;
}

/** Limits the weight-for-height of a person to what the body model can show. */
export function weightLook(heightCm: number, weightKg: number): number {
  const bmi = weightKg / (heightCm / 100) ** 2;
  return clamp((bmi - 22) / 15, -0.35, 1.25);
}

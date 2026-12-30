// Small helpers for points and turns in 3D. x = left of the body, y = up, z = forward; in metres.
export type Vec = [number, number, number];
/** A turn, kept as where the three axes end up. */
export type Turn = [Vec, Vec, Vec];

export const NO_TURN: Turn = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const clamp = (x: number, low = 0, high = 1) => Math.min(Math.max(x, low), high);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
export const distance = (a: Vec, b: Vec) => length(sub(a, b));
export const unit = (a: Vec): Vec => times(a, 1 / (length(a) || 1));

/** Turns a point. */
export const turned = (t: Turn, p: Vec): Vec => [
  t[0][0] * p[0] + t[1][0] * p[1] + t[2][0] * p[2],
  t[0][1] * p[0] + t[1][1] * p[1] + t[2][1] * p[2],
  t[0][2] * p[0] + t[1][2] * p[1] + t[2][2] * p[2],
];

/** First b, then a. */
export const combine = (a: Turn, b: Turn): Turn => [
  turned(a, b[0]),
  turned(a, b[1]),
  turned(a, b[2]),
];

export const opposite = (t: Turn): Turn => [
  [t[0][0], t[1][0], t[2][0]],
  [t[0][1], t[1][1], t[2][1]],
  [t[0][2], t[1][2], t[2][2]],
];

export function turnAround(axis: Vec, angle: number): Turn {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = 1 - c;
  const [x, y, z] = axis;
  return [
    [c + x * x * k, y * x * k + z * s, z * x * k - y * s],
    [x * y * k - z * s, c + y * y * k, z * y * k + x * s],
    [x * z * k + y * s, y * z * k - x * s, c + z * z * k],
  ];
}

function frame(along: Vec, side: Vec): Turn {
  const a = unit(along);
  const b = unit(sub(side, times(a, dot(side, a))));
  return [a, b, cross(a, b)];
}

/** The turn that brings one direction (and its side) to another. */
export const turnBetween = (from: Vec, fromSide: Vec, to: Vec, toSide: Vec): Turn =>
  combine(frame(to, toSide), opposite(frame(from, fromSide)));

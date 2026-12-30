/* eslint-disable @typescript-eslint/no-non-null-assertion --
   The loops below stay inside their lists, and a check for every number would make them slow. */
// The body itself: 13,524 points and 27,036 triangles from the free MakeHuman model (CC0).
// body-data.json also holds eight "directions" the points can move in (man, thinner, heavier,
// more muscle...). shapeBody mixes them into one person.
import { base64ToBytes } from './base64';
import { inflateSync } from 'fflate';
import data from './body-data.json';
import { clamp, type Vec } from './vectors';

const SHAPES = 9;
/** Every body is made this tall; the picture is scaled for the person's real height. */
export const BODY_HEIGHT = 1.75;

export type Model = {
  points: number;
  boneNames: string[];
  /** The points of the basic body, and how they move for each of the other shapes. */
  shapes: Int16Array[];
  triangles: Uint16Array;
  boneOfPoint: Uint8Array;
  boneWeight: Uint8Array;
  /** Soft shade in the folds, worked out in advance. */
  shade: Uint8Array;
  /** How much a point belongs to the arm, so the shirt ends at the shoulder. */
  arm: Uint8Array;
};

export type Shape = {
  positions: Float32Array;
  /** The direction each point faces, for the light. */
  normals: Float32Array;
  joints: Record<string, Vec>;
};

let model: Model | null = null;

/** Unpacks the body, once. */
export function loadModel(): Model {
  if (model) return model;
  const bytes = inflateSync(base64ToBytes(data.z));
  const { buffer, byteOffset } = bytes;
  const n = data.n;
  let at = byteOffset;
  const take = (size: number) => {
    const start = at;
    at += size;
    return start;
  };
  model = {
    points: n,
    boneNames: data.names,
    shapes: Array.from({ length: SHAPES }, () => new Int16Array(buffer, take(n * 6), n * 3)),
    triangles: new Uint16Array(buffer, take(data.ni * 2), data.ni),
    boneOfPoint: new Uint8Array(buffer, take(n * 4), n * 4),
    boneWeight: new Uint8Array(buffer, take(n * 4), n * 4),
    shade: new Uint8Array(buffer, take(n), n),
    arm: new Uint8Array(buffer, take(n), n),
  };
  return model;
}

/**
 * Makes one person.
 * @param weight 0 is a normal weight, below 0 thinner, 1 much heavier
 * @param woman 1 is a woman, 0 a man
 */
export function shapeBody(model: Model, weight: number, woman: number): Shape {
  const man = 1 - woman;
  const thin = clamp(-weight / 0.35);
  const heavy = clamp(weight, 0, 1.3);
  const muscle = 0.62 * (1 - 0.55 * clamp(weight));
  const amounts = [
    1,
    woman,
    man,
    woman * thin,
    woman * heavy * 1.7,
    woman * muscle * 0.55,
    man * thin,
    man * heavy * 1.6,
    man * muscle * 1.05,
  ];

  const size = model.points * 3;
  const positions = new Float32Array(size);
  amounts.forEach((amount, s) => {
    const shape = model.shapes[s];
    if (amount <= 0.001 || !shape) return;
    const k = amount * (data.sc[s] ?? 0);
    for (let i = 0; i < size; i++) positions[i]! += shape[i]! * k;
  });

  // Put the feet on the floor and make the body exactly BODY_HEIGHT tall.
  let low = Infinity;
  let high = -Infinity;
  for (let i = 1; i < size; i += 3) {
    low = Math.min(low, positions[i]!);
    high = Math.max(high, positions[i]!);
  }
  const k = BODY_HEIGHT / (high - low);
  for (let i = 0; i < size; i += 3) {
    positions[i]! *= k;
    positions[i + 1] = (positions[i + 1]! - low) * k;
    positions[i + 2]! *= k;
  }

  // The joints move with the shape, so every body still bends in the right place.
  const joints: Record<string, Vec> = {};
  model.boneNames.forEach((name, bone) => {
    const sum = (axis: number) =>
      amounts.reduce((total, amount, s) => total + amount * (data.J[s]?.[bone]?.[axis] ?? 0), 0);
    joints[name] = [sum(0) * k, (sum(1) - low) * k, sum(2) * k];
  });

  return { positions, normals: normalsOf(positions, model.triangles), joints };
}

/** Each point faces the average direction of the triangles around it. */
function normalsOf(p: Float32Array, triangles: Uint16Array): Float32Array {
  const normals = new Float32Array(p.length);
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i]! * 3;
    const b = triangles[i + 1]! * 3;
    const c = triangles[i + 2]! * 3;
    const ux = p[b]! - p[a]!;
    const uy = p[b + 1]! - p[a + 1]!;
    const uz = p[b + 2]! - p[a + 2]!;
    const vx = p[c]! - p[a]!;
    const vy = p[c + 1]! - p[a + 1]!;
    const vz = p[c + 2]! - p[a + 2]!;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    normals[a]! += x;
    normals[a + 1]! += y;
    normals[a + 2]! += z;
    normals[b]! += x;
    normals[b + 1]! += y;
    normals[b + 2]! += z;
    normals[c]! += x;
    normals[c + 1]! += y;
    normals[c + 2]! += z;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
    normals[i]! /= l;
    normals[i + 1]! /= l;
    normals[i + 2]! /= l;
  }
  return normals;
}

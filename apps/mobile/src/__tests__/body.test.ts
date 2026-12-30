// The 3D body: every pose must fit every person. No graphics chip is needed for these checks.
import { base64ToBytes } from '@/body/base64';
import { liquidAt } from '@/body/LiquidWave';
import { BODY_HEIGHT, loadModel, shapeBody } from '@/body/model';
import { Springs } from '@/body/motion';
import { measuresOf, platesFor, poseOf, settle, weightLook, type PoseName } from '@/body/poses';
import { createSkeleton, reach } from '@/body/skeleton';
import { distance, type Vec } from '@/body/vectors';

const POSES: PoseName[] = ['stand', 'press', 'squat', 'curl', 'deadlift', 'win'];
const PEOPLE = [
  ['a woman', 0, 1],
  ['a man', 0, 0],
  ['a thin woman', -0.35, 1],
  ['a heavy man', 1, 0],
] as const;
const NOTHING = { plates: [], barLift: 9, drop: null };

describe('the body model', () => {
  const model = loadModel();

  it('unpacks completely', () => {
    expect(model.points).toBe(13524);
    expect(Math.max(...model.triangles.subarray(0, 3000))).toBeLessThan(model.points);
    expect(Math.max(...model.boneOfPoint.subarray(0, 3000))).toBeLessThan(model.boneNames.length);
  });

  it.each(PEOPLE)('%s stands on the floor and has the right height', (_, weight, woman) => {
    const { positions, normals } = shapeBody(model, weight, woman);
    let low = Infinity;
    let high = -Infinity;
    for (let i = 1; i < positions.length; i += 3) {
      low = Math.min(low, positions[i] ?? 0);
      high = Math.max(high, positions[i] ?? 0);
    }
    expect(low).toBeCloseTo(0, 4);
    expect(high).toBeCloseTo(BODY_HEIGHT, 4);
    expect(Math.hypot(normals[0] ?? 0, normals[1] ?? 0, normals[2] ?? 0)).toBeCloseTo(1, 4);
  });

  it.each(PEOPLE)('%s keeps arms, legs and feet in one piece in every pose', (_, weight, woman) => {
    const { joints } = shapeBody(model, weight, woman);
    const body = measuresOf(joints);
    const skeleton = createSkeleton(model.boneNames);
    const joint = (name: string): Vec => joints[name] ?? [0, 0, 0];
    /** Where a joint is after its bone, or the bone above it, has moved it. */
    const placed = (bone: string, name: string): Vec => {
      const start = model.boneNames.indexOf(bone) * 12;
      const p = joint(name);
      const row = (r: number) => {
        const [a = 0, b = 0, c = 0, move = 0] = skeleton.bones.subarray(start + r * 4);
        return a * p[0] + b * p[1] + c * p[2] + move;
      };
      return [row(0), row(1), row(2)];
    };
    for (const pose of POSES) {
      for (const amount of [0, 0.5, 1]) {
        skeleton.setPose(settle(poseOf(pose, amount, body, weight), body.hip), joints, NOTHING);
        expect(skeleton.bones.every(Number.isFinite)).toBe(true);
        for (const [upper, lower] of [
          ['uaL', 'faL'],
          ['faL', 'handL'],
          ['thR', 'shR'],
          ['shR', 'ftR'],
        ] as const) {
          expect(distance(placed(upper, lower), placed(lower, lower))).toBeLessThan(0.001);
        }
        expect(placed('ftL', 'ftL')[1]).toBeCloseTo(joint('ftL')[1], 2);
      }
    }
  });
});

describe('small parts', () => {
  it('reads base64', () => {
    expect([...base64ToBytes('SGkh')]).toEqual([72, 105, 33]);
    expect([...base64ToBytes('SGk=')]).toEqual([72, 105]);
    expect([...base64ToBytes('SA==')]).toEqual([72]);
  });

  it('never makes an arm longer than it is', () => {
    const [, hand] = reach([0, 0, 0], [5, 0, 0], [0, 1, 0], 0.3, 0.25);
    expect(hand[0]).toBeLessThan(0.55);
  });

  it('puts the right plates on the bar', () => {
    expect(platesFor(20)).toEqual([]);
    expect(platesFor(40)).toHaveLength(1);
    expect(platesFor(75)).toHaveLength(3);
    expect(platesFor(400)).toHaveLength(3);
  });

  it('keeps the shape inside what the model can show', () => {
    expect(weightLook(175, 67)).toBeCloseTo(0, 1);
    expect(weightLook(150, 250)).toBe(1.25);
    expect(weightLook(200, 40)).toBe(-0.35);
  });

  it('springs arrive, and at once with less movement', () => {
    const springs = new Springs({ x: 0 });
    for (let i = 0; i < 200; i++) springs.step({ x: 100 }, 1 / 60, false);
    expect(springs.atRest({ x: 100 })).toBe(true);
    springs.step({ x: 5 }, 1 / 60, true);
    expect(springs.now.x).toBe(5);
  });

  it('the liquid covers the screen before the colours change', () => {
    expect(liquidAt(true, 1.3).covered).toBe(false);
    expect(liquidAt(true, 1.36)).toMatchObject({ covered: true, spread: 1, done: false });
    expect(liquidAt(false, 0.41)).toMatchObject({ covered: true, spread: 1, opacity: 1 });
    expect(liquidAt(false, 1.8).done).toBe(true);
  });
});

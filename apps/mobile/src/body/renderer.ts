// Draws the body: first a picture from the lamp (to know where the shadows fall), then the soft
// shadow on the floor, then the body with its light, clothes and liquid.
import { createProgram, createSettings, type GL } from './gl';
import { loadModel, shapeBody } from './model';
import { measuresOf, type Measures, type Pose } from './poses';
import { roundShapes, type Part } from './round-shapes';
import { bodyColours, bodyPoints } from './shaders';
import { createSkeleton, extraBoneNumbers, EXTRA_BONES, type Extras } from './skeleton';
import { NO_TURN, type Vec } from './vectors';

const SHADOW_SIZE = 1024;
const EVERYTHING = [-9, 9] as const;
/** Where the body is cut when it is shown in slices (heights in metres). */
const CUTS = [-9, 0.47, 0.93, 1.14, 1.42, 9];
const FLOOR_SQUARES = 10;

export type Look = {
  /** Where the feet are on the screen, and how many points one metre is. */
  x: number;
  feetY: number;
  scale: number;
  /** How the body is turned (radians), and its height compared with the model's 1.75 m. */
  turn: number;
  height: number;
  woman: number;
  /** How high the liquid is: 0 is the floor, 1 the top of the head. */
  liquid: number;
  splash: number;
  night: number;
  /** Everything below this height (metres) is cut away; 0 shows the whole body. */
  cutBelow: number;
  /** The gap between the slices of the body; 0 is a whole body. */
  slices: number;
  /** A spot of liquid (place and size), to show where it hurts. */
  spot: { at: Vec; size: number };
};

export type BodyRenderer = {
  setShape: (weight: number, woman: number) => void;
  measures: () => Measures;
  draw: (pose: Pose, extras: Extras, look: Look, seconds: number) => void;
};

/** Throws when the phone's graphics chip can't do it (OpenGL ES 3 is needed). */
export function createBodyRenderer(
  gl: GL,
  screen: { width: number; height: number },
): BodyRenderer {
  const model = loadModel();
  const boneCount = model.boneNames.length + EXTRA_BONES;
  const program = createProgram(gl, bodyPoints(boneCount), bodyColours);
  const setting = createSettings(gl, program);
  const set1 = (name: string, value: number) => gl.uniform1f(setting(name), value);
  const skeleton = createSkeleton(model.boneNames);
  const floorBone = boneCount - 1;

  // All points: the body first, then the round shapes.
  const round = roundShapes(model.points);
  const count = model.points + round.bones.length;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  positions.set(round.positions, model.points * 3);
  normals.set(round.normals, model.points * 3);
  const boneOfPoint = new Uint8Array(count * 4);
  const boneWeight = new Uint8Array(count * 4);
  boneOfPoint.set(model.boneOfPoint);
  boneWeight.set(model.boneWeight);
  const marks = new Float32Array(count * 2);
  model.shade.forEach((shade, i) => (marks[i * 2] = shade / 255));
  model.arm.forEach((arm, i) => (marks[i * 2 + 1] = arm / 255));
  round.bones.forEach((bone, e) => {
    const i = model.points + e;
    boneOfPoint[i * 4] = model.boneNames.length + bone;
    boneWeight[i * 4] = 255;
    marks[i * 2] = 1;
    marks[i * 2 + 1] = round.materials[e] ?? 0;
  });
  const triangles = new Uint16Array(model.triangles.length + round.triangles.length);
  triangles.set(model.triangles);
  triangles.set(round.triangles, model.triangles.length);

  function sendPoints(
    place: number,
    numbers: Float32Array | Uint8Array,
    perPoint: number,
    asFraction = false,
  ) {
    const buffer = gl.createBuffer();
    const type = numbers instanceof Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, perPoint, type, asFraction, 0, 0);
    return buffer;
  }

  const bodyPlaces = gl.createVertexArray();
  gl.bindVertexArray(bodyPlaces);
  const positionBuffer = sendPoints(0, positions, 3);
  const normalBuffer = sendPoints(1, normals, 3);
  sendPoints(2, boneOfPoint, 4);
  sendPoints(3, boneWeight, 4, true);
  sendPoints(4, marks, 2);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);

  // The floor: small squares, only there to catch the shadow.
  const floor: number[] = [];
  for (let i = 0; i < FLOOR_SQUARES; i++) {
    for (let k = 0; k < FLOOR_SQUARES; k++) {
      for (const [x, z] of [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        floor.push((i + x) * 0.26 - 1.3, 0, (k + z) * 0.26 - 1.3);
      }
    }
  }
  const floorPlaces = gl.createVertexArray();
  gl.bindVertexArray(floorPlaces);
  sendPoints(0, new Float32Array(floor), 3);
  const floorPoints = floor.length / 3;
  const constant = (place: number, numbers: number[], perPoint: number) =>
    sendPoints(
      place,
      Float32Array.from({ length: floorPoints * perPoint }, (_, i) => numbers[i % perPoint] ?? 0),
      perPoint,
    );
  constant(1, [0, 1, 0], 3);
  constant(2, [floorBone, 0, 0, 0], 4);
  constant(3, [1, 0, 0, 0], 4);
  constant(4, [1, 0], 2);

  // The picture from the lamp.
  const shadowPicture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowPicture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
  ] as const) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  const shadowTarget = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowPicture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.uniform1i(setting('D'), 0);

  let joints: Record<string, Vec> = {};
  let shapeNow = '';
  function setShape(weight: number, woman: number) {
    const key = `${weight.toFixed(2)} ${woman.toFixed(2)}`;
    if (key === shapeNow) return;
    shapeNow = key;
    const shape = shapeBody(model, weight, woman);
    joints = shape.joints;
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shape.positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shape.normals);
  }
  setShape(0, 1);

  const setBand = ([low, high]: readonly [number, number]) =>
    gl.uniform2f(setting('band'), low, high);
  const drawBody = () =>
    gl.drawElements(gl.TRIANGLES, model.triangles.length, gl.UNSIGNED_SHORT, 0);
  const drawPart = (name: Part) => {
    const { start, count: size } = round.parts[name];
    const bytes = (model.triangles.length + start) * 2;
    gl.drawElements(gl.TRIANGLES, size, gl.UNSIGNED_SHORT, bytes);
  };

  function drawScene(extras: Extras, look: Look) {
    const cut = look.cutBelow > 0 ? look.cutBelow : -9;
    set1('cu', cut);
    if (look.slices > 0.002) {
      for (let i = 0; i < CUTS.length - 1; i++) {
        setBand([CUTS[i] ?? 0, CUTS[i + 1] ?? 0]);
        set1('off', i * look.slices);
        drawBody();
      }
    } else {
      setBand(EVERYTHING);
      set1('off', 0);
      drawBody();
    }
    setBand(EVERYTHING);
    set1('off', 0);
    set1('cu', -9);
    if (extras.barLift < 1.5) {
      drawPart('bar');
      for (const i of [0, 1, 2] as const) if (extras.plates[i]) drawPart(`plates${i}`);
    }
    if (extras.drop) drawPart('drop');
  }

  /** The floor uses the drop's bone, which is put back afterwards. */
  function drawFloor() {
    const numbers = extraBoneNumbers(skeleton, EXTRA_BONES - 1);
    const before = numbers.slice();
    skeleton.placeExtra(EXTRA_BONES - 1, NO_TURN, [0, 0, 0]);
    gl.uniform4fv(setting('M'), skeleton.bones);
    set1('gd', 1);
    set1('off', 0);
    setBand(EVERYTHING);
    gl.bindVertexArray(floorPlaces);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, floorPoints);
    gl.depthMask(true);
    gl.bindVertexArray(bodyPlaces);
    numbers.set(before);
    gl.uniform4fv(setting('M'), skeleton.bones);
    set1('gd', 0);
  }

  function draw(pose: Pose, extras: Extras, look: Look, seconds: number) {
    skeleton.setPose(pose, joints, extras);
    gl.bindVertexArray(bodyPlaces);
    gl.uniform4fv(setting('M'), skeleton.bones);
    gl.uniform3f(setting('V'), look.x, look.feetY, look.scale);
    gl.uniform2f(setting('S'), screen.width, screen.height);
    set1('a', look.turn);
    set1('k', look.height);
    set1('lv', look.liquid);
    set1('tm', seconds);
    set1('sl', look.splash);
    set1('dk', look.night);
    set1('wm', look.woman);
    set1('wr', 1);
    gl.uniform4f(setting('X'), ...look.spot.at, look.spot.size);

    // From the lamp.
    gl.bindTexture(gl.TEXTURE_2D, null);
    set1('gd', 0);
    set1('sh', 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    drawScene(extras, look);

    // From the user.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, shadowPicture);
    set1('sh', 0);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (look.cutBelow <= 0.05) drawFloor();
    drawScene(extras, look);
  }

  return { setShape, measures: () => measuresOf(joints), draw };
}

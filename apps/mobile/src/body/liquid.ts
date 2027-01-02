// Draws the liquid that shoots over the screen when the theme changes.
import { createProgram, createSettings, type GL } from './gl';
import { ARMS, liquidColours, liquidPoints } from './shaders';
import { clamp } from './vectors';

export type LiquidLook = {
  /** 0 is only a small drop, 1 covers the whole screen. */
  spread: number;
  /** 1 is shiny, 0 is the plain dark background. */
  shine: number;
  opacity: number;
};

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

type Step = LiquidLook & { covered: boolean; done: boolean };

/** What the liquid looks like this many seconds after the switch. */
export function liquidAt(toNight: boolean, s: number): Step {
  if (toNight) {
    return {
      spread: clamp(s / 1.35),
      shine: 1 - smooth(1.35, 1.85, s),
      opacity: 1 - smooth(1.6, 2.05, s),
      covered: s > 1.35,
      done: s > 2.05,
    };
  }
  return {
    spread: 1 - smooth(0.45, 1.7, s),
    shine: smooth(0.1, 0.5, s),
    opacity: smooth(0, 0.35, s),
    covered: s > 0.4,
    done: s > 1.72,
  };
}

/** Where the liquid comes from, and the direction of its arms (radians; the first and the step). */
export type LiquidSource = { x: number; y: number; firstArm: number; armStep: number };

/** Always the same "random" number between 0 and 1 for the same n. */
const random = (n: number) => {
  const x = Math.sin(n * 91.7) * 4375.5;
  return x - Math.floor(x);
};

/** Fills in where each arm is now; see the shader for what the numbers mean. */
function placeArms(
  { firstArm, armStep }: LiquidSource,
  spread: number,
  size: number,
  seconds: number,
  arms: Float32Array,
  bends: Float32Array,
) {
  for (let n = 0; n < ARMS; n++) {
    const angle = firstArm + n * armStep + (random(n + 1) - 0.5) * 0.13;
    const grown = clamp((spread - random(n + 9) * 0.12) / 0.66);
    const length = size * 0.6 + 1000 * (0.62 + 0.5 * random(n + 4)) * grown ** 1.7;
    const thickness = (10 + 16 * random(n + 3)) * (1 + spread);
    arms.set([Math.cos(angle), Math.sin(angle), length, thickness], n * 4);
    const bend = (random(n + 6) - 0.5) * 150 * Math.min(length / 500, 1);
    const dropSize = length >= 60 ? 3 + 5 * random(n + 2) : 0;
    bends.set([bend, n + seconds * 2.2, 34 + 20 * random(n + 7), dropSize], n * 4);
  }
}

export function createLiquid(
  gl: GL,
  screen: { width: number; height: number },
  source: LiquidSource,
) {
  const program = createProgram(gl, liquidPoints, liquidColours);
  const setting = createSettings(gl, program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(setting('screen'), screen.width, screen.height);
  gl.uniform1f(setting('D'), gl.drawingBufferWidth / screen.width);
  gl.uniform2f(setting('C'), source.x, source.y);
  const whole = Math.hypot(screen.width, screen.height) * 1.05;
  const arms = new Float32Array(ARMS * 4);
  const bends = new Float32Array(ARMS * 4);

  return (look: LiquidLook, seconds: number) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const size = 11 + whole * clamp((look.spread - 0.22) / 0.78) ** 2.2;
    placeArms(source, look.spread, size, seconds, arms, bends);
    gl.uniform4fv(setting('A'), arms);
    gl.uniform4fv(setting('B'), bends);
    gl.uniform1f(setting('co'), size);
    gl.uniform1f(setting('edge'), look.spread < 0.99 ? 1 : 0);
    gl.uniform1f(setting('t'), seconds);
    gl.uniform1f(setting('z'), look.shine);
    gl.uniform1f(setting('al'), look.opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

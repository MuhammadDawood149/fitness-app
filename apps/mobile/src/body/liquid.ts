// Draws the liquid that shoots over the screen when the theme changes.
import { createProgram, createSettings, type GL } from './gl';
import { liquidColours, liquidPoints } from './shaders';

export type LiquidLook = {
  /** 0 is only a small drop, 1 covers the whole screen. */
  spread: number;
  /** 1 is shiny, 0 is the plain dark background. */
  shine: number;
  opacity: number;
};

/** Where the liquid comes from, and the direction of its arms (radians; the first and the step). */
export type LiquidSource = { x: number; y: number; firstArm: number; armStep: number };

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
  gl.uniform2f(setting('ar'), source.firstArm, source.armStep);
  gl.uniform1f(setting('rr'), Math.hypot(screen.width, screen.height) * 1.05);

  return (look: LiquidLook, seconds: number) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(setting('p'), look.spread);
    gl.uniform1f(setting('t'), seconds);
    gl.uniform1f(setting('z'), look.shine);
    gl.uniform1f(setting('al'), look.opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

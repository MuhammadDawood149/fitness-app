// Shared steps for talking to the graphics chip.
export type GL = WebGL2RenderingContext;

/** Builds a program for the graphics chip, or throws with the chip's own message. */
export function createProgram(gl: GL, points: string, colours: string): WebGLProgram {
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, points],
    [gl.FRAGMENT_SHADER, colours],
  ] as const;
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('The graphics chip is not available');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'Program failed');
  }
  return program;
}

/** Finds the settings ("uniforms") of a program, each one only once. */
export function createSettings(gl: GL, program: WebGLProgram) {
  const places = new Map<string, WebGLUniformLocation | null>();
  return (name: string) => {
    let place = places.get(name);
    if (place === undefined) {
      place = gl.getUniformLocation(program, name);
      places.set(name, place);
    }
    return place;
  };
}

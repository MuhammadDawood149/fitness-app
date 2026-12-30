// The bar, the plates and the drop: simple round shapes, made by turning a line around an axis.
type Outline = [along: number, radius: number][];
export type Part = 'bar' | 'plates0' | 'plates1' | 'plates2' | 'drop';

/** What a round shape is made of; the light program looks at this number. */
const METAL = 2;
const LIQUID = 3;

const BAR: Outline = [
  [-0.66, 0],
  [-0.66, 0.0125],
  [-0.655, 0.0135],
  [0.655, 0.0135],
  [0.66, 0.0125],
  [0.66, 0],
];
const PLATE: Outline = [
  [-0.017, 0],
  [-0.017, 0.86],
  [-0.014, 0.97],
  [-0.008, 1],
  [0.008, 1],
  [0.014, 0.97],
  [0.017, 0.86],
  [0.01, 0.8],
  [0.01, 0.35],
  [0.017, 0.3],
  [0.017, 0],
];
const DROP: Outline = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 13) * Math.PI;
  return [-Math.cos(angle), Math.sin(angle)];
});

export type RoundShapes = {
  positions: number[];
  normals: number[];
  /** Which extra bone each point follows. */
  bones: number[];
  materials: number[];
  triangles: number[];
  /** Where each part is in the list of triangles: first number and how many. */
  parts: Record<Part, { start: number; count: number }>;
};

export function roundShapes(firstPoint: number): RoundShapes {
  const shapes: RoundShapes = {
    positions: [],
    normals: [],
    bones: [],
    materials: [],
    triangles: [],
    parts: {} as RoundShapes['parts'],
  };

  function turnOnLathe(outline: Outline, bone: number, material: number, steps: number) {
    const base = firstPoint + shapes.bones.length;
    outline.forEach(([along, radius], j) => {
      const before = outline[Math.max(j - 1, 0)] ?? [0, 0];
      const after = outline[Math.min(j + 1, outline.length - 1)] ?? [0, 0];
      const dx = after[0] - before[0];
      const dr = after[1] - before[1];
      const l = Math.hypot(dx, dr) || 1;
      for (let i = 0; i <= steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        shapes.positions.push(along, radius * c, radius * s);
        shapes.normals.push(-dr / l, (dx / l) * c, (dx / l) * s);
        shapes.bones.push(bone);
        shapes.materials.push(material);
      }
    });
    for (let j = 0; j < outline.length - 1; j++) {
      for (let i = 0; i < steps; i++) {
        const q = base + j * (steps + 1) + i;
        const up = q + steps + 1;
        shapes.triangles.push(q, q + 1, up, q + 1, up + 1, up);
      }
    }
  }

  function part(name: Part, make: () => void) {
    const start = shapes.triangles.length;
    make();
    shapes.parts[name] = { start, count: shapes.triangles.length - start };
  }

  part('bar', () => turnOnLathe(BAR, 0, METAL, 36));
  for (const i of [0, 1, 2] as const) {
    part(`plates${i}`, () => {
      for (const side of [1, -1]) {
        const at = (0.455 + i * 0.038) * side;
        turnOnLathe(
          PLATE.map(([along, radius]) => [along + at, radius]),
          1 + i,
          METAL,
          36,
        );
      }
    });
  }
  part('drop', () => turnOnLathe(DROP, 4, LIQUID, 24));
  return shapes;
}

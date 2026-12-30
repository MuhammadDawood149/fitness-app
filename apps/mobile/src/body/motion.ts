// Moves numbers to a new value like a spring: fast at first, with a small bounce at the end.
type Spring = { stiffness: number; damping: number };

const NORMAL: Spring = { stiffness: 70, damping: 15 };
/** Liquid swings back and forth for a while; a spot jumps into place. */
const SPECIAL: Record<string, Spring> = {
  liquid: { stiffness: 38, damping: 7 },
  spot: { stiffness: 120, damping: 14 },
};
const LONGEST_STEP = 0.04;

export type Numbers = Record<string, number>;

export class Springs<T extends Numbers> {
  now: T;
  speed: Numbers = {};

  constructor(start: T) {
    this.now = { ...start };
  }

  /** Moves everything a little closer to its goal. With `calm`, it is there at once. */
  step(goal: T, seconds: number, calm: boolean) {
    const dt = Math.min(seconds, LONGEST_STEP);
    for (const name in goal) {
      const now = this.now[name] ?? 0;
      const to = goal[name] ?? 0;
      if (calm) {
        this.now[name] = to as T[typeof name];
        this.speed[name] = 0;
        continue;
      }
      const { stiffness, damping } = SPECIAL[name] ?? NORMAL;
      const before = this.speed[name] ?? 0;
      const speed = before + ((to - now) * stiffness - before * damping) * dt;
      this.speed[name] = speed;
      this.now[name] = (now + speed * dt) as T[typeof name];
    }
  }

  /** True when nothing moves any more. */
  atRest(goal: T): boolean {
    return Object.keys(goal).every((name) => {
      const size = Math.max(Math.abs(goal[name] ?? 0), 1);
      const away = Math.abs((goal[name] ?? 0) - (this.now[name] ?? 0));
      return away < size * 0.002 && Math.abs(this.speed[name] ?? 0) < size * 0.01;
    });
  }
}

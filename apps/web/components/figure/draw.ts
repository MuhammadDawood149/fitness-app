// Draws the 3D figure of the app on the website, with the drawing code of the app itself. It stands
// in the place of the page that is in view, and glides to the next one when the visitor scrolls.
import { Springs } from '../../../mobile/src/body/motion';
import { between, platesFor, poseOf, settle, type Pose } from '../../../mobile/src/body/poses';
import { createBodyRenderer } from '../../../mobile/src/body/renderer';
import { clamp } from '../../../mobile/src/body/vectors';
import { isDark, places, wave, wishes, type Place } from './stage';

const BODY_METRES = 1.75;
const EMPTY = -0.06;
const BAR_AWAY = 9;
/** After a longer pause than this the figure goes on from where it was. */
const LONGEST_PAUSE = 0.25;
/** The springs need small steps, also when the computer draws only a few pictures a second. */
const STEP = 0.02;
/** Slower than this for a while: draw with fewer dots. */
const SLOW_PICTURE = 0.03;

/** Starts drawing, and returns how to stop. Throws if the graphics chip can't do it. */
export function startFigure(canvas: HTMLCanvasElement): () => void {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) throw new Error('No WebGL 2');
  const screen = { width: 1, height: 1 };
  const renderer = createBodyRenderer(gl, screen);
  renderer.setShape(0, 1);
  const body = renderer.measures();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const slots = places.flatMap((place) => {
    const element = document.querySelector(`[data-place="${place}"]`);
    return element ? [{ place, element }] : [];
  });
  const level = document.querySelector<HTMLElement>('[data-level]');

  let sharp = 2;
  let slow = 0;
  function resize() {
    screen.width = innerWidth;
    screen.height = innerHeight;
    const dots = Math.min(devicePixelRatio, sharp);
    canvas.width = Math.round(innerWidth * dots);
    canvas.height = Math.round(innerHeight * dots);
  }
  resize();
  addEventListener('resize', resize);
  let pointer = 0;
  const look = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') pointer = event.clientX / innerWidth - 0.5;
  };
  addEventListener('pointermove', look);

  let now: Place | null = null;
  /** How far the figure still is from its place. It follows the page exactly when this is 0. */
  let away: Springs<{ x: number; feetY: number; scale: number }> | null = null;
  let springs: Springs<{ turn: number; liquid: number; bar: number; night: number }> | null = null;
  let drawn = { x: 0, feetY: 0, scale: 1 };
  let pose: Pose | null = null;
  let splash = 0;
  /** The last weight, so the plates leave together with the bar. */
  let kg = 0;
  let before = 0;
  let next = 0;

  const draw = (time: number) => {
    next = requestAnimationFrame(draw);
    if (wave.moving && springs?.now.night === Number(isDark())) return;
    const passed = (time - before) / 1000;
    const dt = Math.min(passed, LONGEST_PAUSE);
    before = time;
    // The browser slows down a window that is not in use: that says nothing about the computer.
    slow = passed > SLOW_PICTURE && document.hasFocus() ? slow + 1 : Math.max(slow - 1, 0);
    if (slow > 40 && sharp > 0.75) {
      sharp = Math.min(sharp, devicePixelRatio) * 0.75;
      slow = 0;
      resize();
    }
    const steps = Math.ceil(dt / STEP);
    const seconds = time / 1000;

    const middle = innerHeight / 2;
    const near = slots
      .map(({ place, element }) => {
        const box = element.getBoundingClientRect();
        return { place, box, far: Math.abs(box.top + box.height / 2 - middle) };
      })
      .sort((a, b) => a.far - b.far)[0];
    if (!near) return;
    const wish = wishes[near.place];
    const at = {
      x: near.box.left + near.box.width / 2,
      feetY: near.box.bottom - near.box.height * 0.04,
      scale: near.box.height / wish.metres,
    };
    const rest = { x: 0, feetY: 0, scale: 0 };
    away ??= new Springs(rest);
    if (now !== near.place) {
      if (now) {
        away.now = {
          x: drawn.x - at.x,
          feetY: drawn.feetY - at.feetY,
          scale: drawn.scale - at.scale,
        };
      }
      now = near.place;
    }
    for (let i = 0; i < steps; i++) away.step(rest, dt / steps, calm);
    drawn = {
      x: at.x + away.now.x,
      feetY: at.feetY + away.now.feetY,
      scale: at.scale + away.now.scale,
    };

    const goal = {
      turn: wish.turn + (calm ? 0 : pointer * 0.9),
      liquid: wish.liquid > 0 ? clamp(wish.liquid, 0, 1.02) : EMPTY,
      bar: wish.barKg === null ? 1 : 0,
      night: isDark() ? 1 : 0,
    };
    springs ??= new Springs(goal);
    for (let i = 0; i < steps; i++) springs.step(goal, dt / steps, calm);
    springs.now.night = goal.night;
    const { turn, liquid, bar, night } = springs.now;
    splash = Math.max(clamp(Math.abs(springs.speed.liquid ?? 0) * 7), splash * Math.exp(-1.6 * dt));

    // The label stays on the surface of the liquid.
    if (level) {
      const height = Math.max(liquid, 0) * BODY_METRES * drawn.scale;
      level.style.transform = `translateY(${-height}px)`;
    }
    if (near.box.bottom < -60 || near.box.top > innerHeight + 60) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      return;
    }

    kg = wish.barKg ?? kg;
    const amount = wish.loop && !calm ? 0.5 - 0.5 * Math.cos(seconds * 1.7) : wish.loop ? 0.5 : 0;
    const wanted = poseOf(wish.pose, amount, body, 0);
    if (!calm && wish.pose === 'stand') {
      const breath = Math.sin(seconds * 1.5);
      wanted.breath = 0.01 * breath;
      wanted.hips.lean += 0.006 * breath;
    }
    const settled = settle(wanted, body.hip);
    pose = pose && !calm ? between(pose, settled, 1 - Math.exp(-10 * dt)) : settled;
    renderer.draw(
      pose,
      {
        plates: platesFor(kg),
        barLift: bar > 0.97 ? BAR_AWAY : bar * 2.5,
        drop: null,
      },
      {
        ...drawn,
        turn,
        height: 1,
        woman: 1,
        liquid,
        splash,
        night,
        cutBelow: 0,
        slices: 0,
        spot: { at: [0, 0, 0], size: 0 },
      },
      seconds,
    );
  };
  next = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(next);
    removeEventListener('resize', resize);
    removeEventListener('pointermove', look);
  };
}

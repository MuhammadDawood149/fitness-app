'use client';
// The black drop of the app: liquid shoots over the page, and the colours change under it.
import { useEffect, useRef } from 'react';
import { createLiquid, liquidAt } from '../../../mobile/src/body/liquid';
import { isDark, wave } from './stage';

const KEY = 'easyfit-look';
const LONGEST_STEP = 0.2;

export function LookSwitch({ label }: { label: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const busy = useRef(false);

  const show = (look: string) => {
    document.documentElement.dataset.look = look;
    button.current?.setAttribute('aria-pressed', String(look === 'dark'));
  };
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      // Storage is off: follow the computer.
    }
    if (saved) show(saved);
    button.current?.setAttribute('aria-pressed', String(isDark()));
  }, []);

  function change() {
    if (busy.current) return;
    const toNight = !isDark();
    const switchNow = () => {
      show(toNight ? 'dark' : 'light');
      try {
        localStorage.setItem(KEY, toNight ? 'dark' : 'light');
      } catch {
        // Only for this visit then.
      }
    };
    const sheet = canvas.current;
    const box = button.current?.getBoundingClientRect();
    const gl = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? null
      : sheet?.getContext('webgl2', { alpha: true });
    if (!gl || !sheet || !box) return switchNow();

    busy.current = true;
    wave.moving = true;
    const screen = { width: innerWidth, height: innerHeight };
    sheet.width = screen.width;
    sheet.height = screen.height;
    sheet.hidden = false;
    const x = box.left + box.width / 2;
    const fromLeft = x < screen.width / 2;
    const draw = createLiquid(gl, screen, {
      x,
      y: box.top + box.height / 2,
      firstArm: fromLeft ? Math.PI - 1.42 : 1.42,
      armStep: fromLeft ? -0.21 : 0.21,
    });
    let before = 0;
    let seconds = 0;
    let covered = false;
    const frame = (time: number) => {
      seconds += before ? Math.min((time - before) / 1000, LONGEST_STEP) : 0;
      before = time;
      const step = liquidAt(toNight, seconds);
      if (step.covered && !covered) {
        covered = true;
        switchNow();
      }
      if (step.done) {
        sheet.hidden = true;
        busy.current = false;
        wave.moving = false;
        return;
      }
      draw(step, seconds);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  return (
    <>
      <button ref={button} type="button" className="drop" aria-label={label} onClick={change} />
      <canvas ref={canvas} className="wave" hidden aria-hidden />
    </>
  );
}

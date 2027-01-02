// Black liquid that shoots over the whole screen when the theme changes to dark, and pulls back
// when it changes to light.
import { useEffect, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import type { createLiquid, LiquidLook } from './liquid';
import { mirrored } from './mirrored';
import { holdBody } from './stage';
import { clamp } from './vectors';

/** Soft shapes don't need every dot of the screen. */
const DOTS_PER_POINT = 1;
/** After a hiccup of the phone the liquid goes on from where it was, instead of jumping ahead. */
const LONGEST_STEP = 0.04;
/** Pictures to wait while all screens get their new colours under the liquid. */
const WAIT = 4;
const LONGEST_MS = 5000;
const SOURCE = { fromRight: 42, y: 40, firstArm: 1.42, armStep: 0.21 };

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

type Props = {
  toNight: boolean;
  /** The screen is covered: now the colours can change unseen. */
  onCovered: () => void;
  onDone: () => void;
};

export function LiquidWave({ toNight, onCovered, onDone }: Props) {
  const { width, height } = useWindowDimensions();
  const [drawer, setDrawer] = useState<{
    gl: ExpoWebGLRenderingContext;
    draw: ReturnType<typeof createLiquid>;
  }>();
  const callbacks = useRef({ onCovered, onDone });
  useEffect(() => {
    callbacks.current = { onCovered, onDone };
  });

  // The body would take half of the graphics chip's time, and nobody looks at it now.
  useEffect(() => {
    holdBody(true);
    return () => holdBody(false);
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const { gl, draw: drawLiquid } = drawer;
    let before = 0;
    let seconds = 0;
    let waves = 0;
    let wait = 0;
    let covered = false;
    let next = 0;
    const draw = (time: number) => {
      const passed = before ? Math.min((time - before) / 1000, LONGEST_STEP) : 0;
      before = time;
      waves += passed;
      if (wait > 0) wait--;
      else seconds += passed;
      const step = liquidAt(toNight, seconds);
      if (step.covered && !covered) {
        covered = true;
        wait = WAIT;
        callbacks.current.onCovered();
      }
      if (step.done) {
        callbacks.current.onDone();
        return;
      }
      // Waits until the last picture is ready, so slow phones don't collect a queue of them.
      gl.getError();
      drawLiquid(step, waves);
      gl.endFrameEXP();
      next = requestAnimationFrame(draw);
    };
    next = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(next);
  }, [drawer, toNight]);

  // If the graphics chip never answers, change the colours anyway.
  useEffect(() => {
    const timer = setTimeout(() => {
      callbacks.current.onCovered();
      callbacks.current.onDone();
    }, LONGEST_MS);
    return () => clearTimeout(timer);
  }, []);

  async function start(gl: ExpoWebGLRenderingContext) {
    try {
      const { createLiquid: create } = await import('./liquid');
      const { fromRight, ...source } = SOURCE;
      setDrawer({ gl, draw: create(gl, { width, height }, { ...source, x: width - fromRight }) });
    } catch {
      // No liquid on this phone: change the colours at once.
      onCovered();
      onDone();
    }
  }

  const shrink = Math.min(DOTS_PER_POINT / PixelRatio.get(), 1);
  return (
    <View
      style={[StyleSheet.absoluteFill, mirrored]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <GLView
        style={{
          width: width * shrink,
          height: height * shrink,
          transformOrigin: 'top left',
          transform: [{ scale: 1 / shrink }],
        }}
        onContextCreate={(gl) => void start(gl)}
      />
    </View>
  );
}

// The one body of the app. It stands behind all screens; a screen without its own background
// shows it, and says with useBody(...) what it should do.
import { useEffect, useRef, useState } from 'react';
import { AppState, PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { createAnimation } from './animate';
import { Studio } from './Studio';
import { countPicture, speed } from './speed';
import { bodyFailed, getStage, useStage } from './stage';
import { mirrored } from './mirrored';
import { useCalm } from './use-calm';
import { useColors, useLook } from '@/theme';

/** Sharper than this can't be seen, but costs time and battery. */
const MOST_DOTS_PER_POINT = 2;

/** After a pause the body goes on from where it was. */
const LONGEST_STEP = 0.05;

type Animate = ReturnType<typeof createAnimation>;

export function BodyStage() {
  const { wish, person, failed, held } = useStage();
  const { width, height } = useWindowDimensions();
  const calm = useCalm();
  const look = useLook();
  const colors = useColors();
  const [drawer, setDrawer] = useState<{ gl: ExpoWebGLRenderingContext; animate: Animate }>();
  const [awake, setAwake] = useState(true);
  // Created when a screen asks for the body for the first time, and kept from then on.
  const [wanted, setWanted] = useState(false);
  if (wish && !wanted) setWanted(true);
  const visible = wish !== null;
  const lastPicture = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (s) => setAwake(s === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!drawer || !visible || !awake) return;
    const { gl, animate } = drawer;
    let next = 0;
    const draw = (time: number) => {
      const stage = getStage();
      if (!stage.wish) return;
      const started = performance.now();
      const seconds = time / 1000;
      const moving = animate(
        stage.wish,
        stage.person,
        seconds,
        Math.min(seconds - lastPicture.current, LONGEST_STEP),
        calm,
      );
      lastPicture.current = seconds;
      gl.endFrameEXP();
      countPicture(started, () => gl.getError());
      if (moving && !held) next = requestAnimationFrame(draw);
    };
    next = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(next);
    // wish, person and look: when the drawing has stopped (less movement, or held), a change needs
    // a new picture.
  }, [drawer, visible, awake, calm, wish, person, look, held]);

  // Behind everything, so screens without a background have one.
  const background = { backgroundColor: colors.background };
  if (!wanted || failed) return <View style={[StyleSheet.absoluteFill, background]} />;

  async function start(gl: ExpoWebGLRenderingContext) {
    const started = performance.now();
    try {
      // Loaded only now, so the body model doesn't slow down the start of the app.
      const { createBodyRenderer } = await import('./renderer');
      const screen = { width, height };
      setDrawer({ gl, animate: createAnimation(createBodyRenderer(gl, screen), screen) });
      speed.ready = performance.now() - started;
    } catch (error) {
      speed.problem = String(error);
      bodyFailed(); // an old graphics chip: the app works without the body
    }
  }

  const shrink = Math.min(MOST_DOTS_PER_POINT / PixelRatio.get(), 1);
  return (
    <View
      style={[StyleSheet.absoluteFill, background, mirrored]}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {visible ? <Studio /> : null}
      <GLView
        style={{
          width: width * shrink,
          height: height * shrink,
          transformOrigin: 'top left',
          transform: [{ scale: 1 / shrink }],
          opacity: visible ? 1 : 0,
        }}
        onContextCreate={(gl) => void start(gl)}
      />
    </View>
  );
}

// Lets the user swipe a round knob from the start of a button to the end: to the right, or in
// Urdu to the left.
import { useEffect, useState } from 'react';
import { Animated, I18nManager, PanResponder, type LayoutChangeEvent } from 'react-native';

/** From here on, letting go finishes the swipe instead of taking it back. */
const FAR_ENOUGH = 0.6;
/** A finger always moves a little during a tap. */
const TAP_MOVES = 8;

type Options = {
  /** How wide the knob is, with the space on both sides of it. */
  size: number;
  disabled: boolean;
  onDone: () => void;
};

function createSwipe(first: Options) {
  let options = first;
  let width = 0;
  /** 1 to the right, -1 to the left. */
  const side = I18nManager.isRTL ? -1 : 1;
  const moved = new Animated.Value(0);
  const way = () => Math.max(width - options.size, 1);
  const back = () =>
    Animated.spring(moved, { toValue: 0, bounciness: 4, useNativeDriver: true }).start();

  const { panHandlers } = PanResponder.create({
    // Only a move to the side is a swipe: up and down still scrolls the screen.
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      !options.disabled && dx * side > TAP_MOVES && dx * side > Math.abs(dy) * 1.5,
    onPanResponderMove: (_, { dx }) =>
      moved.setValue(Math.min(Math.max(dx * side, 0), way()) * side),
    onPanResponderRelease: (_, { dx, vx }) => {
      const far = dx * side;
      const done = far > way() * FAR_ENOUGH || (vx * side > 0.8 && far > way() * 0.3);
      if (!done || options.disabled) return back();
      Animated.timing(moved, { toValue: way() * side, duration: 120, useNativeDriver: true }).start(
        () => {
          if (!options.disabled) options.onDone();
          back(); // for when the button stays on the screen
        },
      );
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderTerminate: back,
  });

  return {
    moved,
    handlers: {
      ...panHandlers,
      onLayout: (event: LayoutChangeEvent) => {
        width = event.nativeEvent.layout.width;
      },
    },
    update: (next: Options) => {
      options = next;
    },
  };
}

export function useSwipe(options: Options) {
  const [swipe] = useState(() => createSwipe(options));
  useEffect(() => swipe.update(options));
  return swipe;
}

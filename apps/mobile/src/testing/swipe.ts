import { act } from '@testing-library/react-native';

type Handlers = Record<string, ((event: unknown) => unknown) | undefined>;

/** A finger that goes over a view this wide, from one place to the next, and is lifted at the end. */
export async function swipe(props: object, width: number, xs: number[], y = 0) {
  const on = props as Handlers;
  const event = (i: number) => {
    const touch = {
      touchActive: true,
      startPageX: xs[0],
      startPageY: 0,
      startTimeStamp: 0,
      currentPageX: xs[i],
      currentPageY: y,
      currentTimeStamp: i * 500 + 1,
      previousPageX: xs[Math.max(i - 1, 0)],
      previousPageY: 0,
      previousTimeStamp: i * 500 - 499,
    };
    return {
      nativeEvent: { touches: [touch] },
      touchHistory: {
        touchBank: [touch],
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: touch.currentTimeStamp,
      },
    };
  };
  let taken = false;
  await act(() => {
    on.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width, height: 60 } } });
    on.onStartShouldSetResponderCapture?.(event(0));
    xs.forEach((_, i) => {
      if (i === 0) return;
      if (taken) on.onResponderMove?.(event(i));
      else if (on.onMoveShouldSetResponderCapture?.(event(i))) {
        taken = true;
        on.onResponderGrant?.(event(i));
      }
    });
    if (taken) on.onResponderRelease?.(event(xs.length - 1));
  });
  return taken;
}

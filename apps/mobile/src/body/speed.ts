// How fast this phone draws the body. Only measured in test builds (see eas.json).
export const BODY_TEST = process.env.EXPO_PUBLIC_BODY_TEST === '1';

/** Milliseconds, and pictures per second. */
export const speed = { ready: 0, picture: 0, perSecond: 0, problem: '' };

const EVERY = 30;
let pictures = 0;
let since = 0;

/** Counts a picture. Now and then it waits for the graphics chip, to see how long it needs. */
export function countPicture(started: number, waitForChip: () => void) {
  if (!BODY_TEST) return;
  pictures++;
  if (pictures % EVERY !== 0) return;
  waitForChip();
  const now = performance.now();
  speed.picture = now - started;
  speed.perSecond = (EVERY * 1000) / (now - since);
  since = now;
}

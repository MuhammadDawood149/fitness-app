// Where progress data is in the cache. The cache is emptied on sign-out (root layout), so these
// keys need no user id.
export const WEIGHTS = ['progress', 'weights'];
export const CHECK_INS = ['progress', 'checkIns'];
export const MEASUREMENTS = ['progress', 'measurements'];
export const STREAKS = ['progress', 'streaks'];
export const WEEKS = ['progress', 'weeks'];
export const weekKey = (monday: string) => ['progress', 'week', monday];

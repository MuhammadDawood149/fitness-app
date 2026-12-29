// Where gym data is in the cache. The cache is emptied on sign-out (root layout), so these keys
// need no user id.
export const EXERCISES = ['gym', 'exercises'];
export const PLAN = ['gym', 'plan'];
export const PROGRESS = ['gym', 'progress'];
export const WEEK = ['gym', 'week'];
/** Everything about earlier workouts that isn't kept on the phone. */
export const PAST = ['gym', 'past'];
export const TEMPLATES = ['gym', 'templates'];
export const templateKey = (id: string) => ['gym', 'template', id];

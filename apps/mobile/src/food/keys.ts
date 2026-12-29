// Where food data is in the cache. The cache is emptied on sign-out (root layout), so these keys
// need no user id.
export const dayKey = (date: string) => ['day', date];
export const foodKey = (id: string) => ['food', id];
export const RECENT = ['foods', 'recent'];
export const FAVOURITES = ['foods', 'favourites'];
export const MINE = ['foods', 'mine'];
export const SYSTEM = ['foods', 'system'];
export const SEARCH = ['foods', 'search'];
export const WAITING = ['waiting'];

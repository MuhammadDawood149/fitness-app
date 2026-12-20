// What every route can read from the request context (`c.var`), set by the sign-in middleware.
import type { Hono } from 'hono';
import type { AppDeps, AuthUser, Store } from './deps.ts';

export interface Env {
  Variables: {
    deps: AppDeps;
    user: AuthUser;
    store: Store;
  };
}

export type App = Hono<Env>;

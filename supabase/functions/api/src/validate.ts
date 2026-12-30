// Checks request input with the shared Zod schemas (SRS section 6: "failures return 400 naming
// the field"). If the input has a `today`, it is also checked against the server's clock (D-35),
// so no route can forget to.
import type { Context } from 'hono';
import { isoDateSchema } from '@easyfit/shared';
import { z } from 'zod';
import type { Env } from './env.ts';
import { ApiFailure } from './errors.ts';
import { isTodayAcceptable } from './today.ts';

function check<S extends z.ZodType>(c: Context<Env>, schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue && issue.path.length > 0 ? issue.path.join('.') : undefined;
    const message = issue?.message ?? 'The request is not valid.';
    throw new ApiFailure(400, 'VALIDATION', field ? `${field}: ${message}` : message, {
      ...(field ? { field } : {}),
    });
  }

  const data: unknown = result.data;
  if (typeof data === 'object' && data !== null && 'today' in data) {
    const today = (data as { today: unknown }).today;
    if (typeof today === 'string' && !isTodayAcceptable(today, c.var.deps.now())) {
      throw new ApiFailure(400, 'INVALID_TODAY', "today must be the phone's current date.", {
        field: 'today',
      });
    }
  }
  return result.data;
}

/** The JSON body, checked against `schema`. */
export async function readBody<S extends z.ZodType>(
  c: Context<Env>,
  schema: S,
): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new ApiFailure(400, 'VALIDATION', 'The request body must be JSON.');
  }
  return check(c, schema, body);
}

/** The query string (?today=...), checked against `schema`. */
export function readQuery<S extends z.ZodType>(c: Context<Env>, schema: S): z.output<S> {
  return check(c, schema, c.req.query());
}

const uuidSchema = z.uuid();

/** An id from the path, or null if it isn't one: the caller then answers "not found". */
export function idParam(c: Context<Env>, name: string): string | null {
  const result = uuidSchema.safeParse(c.req.param(name));
  return result.success ? result.data : null;
}

/** The date in the path, or 400. */
export function dateParam(c: Context<Env>): string {
  const result = isoDateSchema.safeParse(c.req.param('date'));
  if (!result.success) {
    throw new ApiFailure(400, 'VALIDATION', 'date: Must be a real date as YYYY-MM-DD', {
      field: 'date',
    });
  }
  return result.data;
}

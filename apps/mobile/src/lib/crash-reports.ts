// Tells the team when the app crashes (FR-6.15), without anything about the user (NFR-6.3).
// Without an address (EXPO_PUBLIC_SENTRY_DSN) nothing is ever sent.
import * as Sentry from '@sentry/react-native';
import { config } from './config';

/** What is left of an error's text: numbers and quoted parts could come from the user's data. */
export const withoutData = (text: string) =>
  text
    .replace(/\S+@\S+/g, '[email]')
    .replace(/(["'`]).*?\1/gs, '[text]')
    .replace(/\d+([.,]\d+)*/g, '[number]')
    .slice(0, 300);

/** Keeps only what helps to find the mistake: the kind of error, the place in the code, the phone. */
export function onlyTheMistake(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  const { os, device, app } = event.contexts ?? {};
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    dist: event.dist,
    environment: event.environment,
    sdk: event.sdk,
    debug_meta: event.debug_meta,
    exception: {
      values: event.exception?.values?.map(({ type, value, mechanism, stacktrace }) => ({
        type,
        value: withoutData(value ?? ''),
        mechanism: mechanism && { type: mechanism.type, handled: mechanism.handled },
        stacktrace: {
          frames: stacktrace?.frames?.map((frame) => ({
            filename: frame.filename,
            function: frame.function,
            lineno: frame.lineno,
            colno: frame.colno,
            in_app: frame.in_app,
          })),
        },
      })),
    },
    contexts: {
      os: { name: os?.name, version: os?.version },
      device: { brand: device?.brand, model: device?.model, memory_size: device?.memory_size },
      app: { app_version: app?.app_version, app_build: app?.app_build },
    },
  };
}

export function startCrashReports() {
  if (!config.crashReportsUrl) return;
  Sentry.init({
    dsn: config.crashReportsUrl,
    sendDefaultPii: false,
    // What the user did before the crash isn't kept at all.
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    beforeSend: onlyTheMistake,
  });
}

export const reportCrash = (error: unknown) => void Sentry.captureException(error);

// Notifications that the phone itself shows at the right time. Nothing goes through a server.
import { requireOptionalNativeModule } from 'expo';
import type * as NotificationsModule from 'expo-notifications';

/** Null in a build made before this package was added: loading it would crash the app. */
export function notifications(): typeof NotificationsModule | null {
  if (!requireOptionalNativeModule('ExpoNotificationScheduler')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as typeof NotificationsModule;
}

/** One after another, so what was cancelled can't come back because it was still being made. */
export function inOrder() {
  let line: Promise<unknown> = Promise.resolve();
  return (job: () => Promise<unknown>) => {
    // The app works without notifications, so a problem here is no reason to stop.
    line = line.then(job).catch(() => undefined);
  };
}

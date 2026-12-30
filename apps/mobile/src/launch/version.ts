import { expo } from '../../app.json';

/**
 * The version of the installed app, such as "0.1.0". Read from the file itself, so it is never
 * unknown: an unknown version would look too old, and nobody could use the app.
 */
export const APP_VERSION = expo.version;

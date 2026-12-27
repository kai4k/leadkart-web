import { APPS } from '../../../src/lib/config/nav.ts';
import { tabLayout } from '../../../src/lib/layouts/tab-bar.ts';

/**
 * The app catalogue as the dock draws it for a viewer who may open everything, and the phone tab bar's split of it,
 * both read from what the app itself draws from: an app added to `APPS` is one the shell specs already expect.
 */
export const DOCK_APP_KEYS = APPS.map((a) => a.key);

const { tabs, more } = tabLayout(APPS);

/** The tab bar's four tabs, by phone priority. */
export const TAB_BAR_KEYS = tabs.map((a) => a.key);

/** The other apps' labels in the More sheet, by phone priority. */
export const MORE_SHEET_APPS = more.map((a) => a.label);

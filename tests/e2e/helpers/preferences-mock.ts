import type { Page } from '@playwright/test';
import { decodePreferences, PREFERENCES_COOKIE } from '../../../src/lib/features/preferences/codec';
import {
	DEFAULT_PREFERENCES,
	type Preferences
} from '../../../src/lib/features/preferences/schema';
import type { MockFixture } from './mock';

/** Go's wire shape for the saved look (`GET` / `PUT /api/v1/auth/me/preferences`): snake_case, a boolean dock auto-hide. */
function goPreferences(p: Preferences) {
	return {
		palette: p.palette,
		mode: p.mode,
		dock: p.dock,
		auto_hide_dock: p.autoHideDock === 'on',
		density: p.density,
		transparency: p.transparency
	};
}

/**
 * The saved-look routes of a signed-in shell, as Go answers them, holding `look`. The PUT answers the
 * same body: the page ignores it.
 */
export function savedLookMocks(look: Preferences = DEFAULT_PREFERENCES): MockFixture[] {
	const body = goPreferences(look);
	return [
		{ method: 'GET', path: '/api/v1/auth/me/preferences', status: 200, body },
		{ method: 'PUT', path: '/api/v1/auth/me/preferences', status: 200, body }
	];
}

/**
 * The same, with the server holding the device's own look (the `lk_ui` cookie a spec set before signing
 * in, else the defaults), so the shell's after-sign-in read changes nothing. A spec that wants the
 * server to disagree registers its own GET after this.
 */
export async function preferencesMocks(page: Page): Promise<MockFixture[]> {
	const cookie = (await page.context().cookies()).find((c) => c.name === PREFERENCES_COOKIE);
	return savedLookMocks(cookie ? decodePreferences(cookie.value) : DEFAULT_PREFERENCES);
}

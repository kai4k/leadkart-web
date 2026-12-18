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
		transparency: p.transparency,
		shortcuts: p.shortcuts === 'on'
	};
}

const PATH = '/api/v1/auth/me/preferences';
const SAVED_AT = '2026-11-20T10:00:00Z';

/**
 * The saved-look routes of a signed-in shell, as Go answers them, holding `look` (saved at
 * `updated_at`). The PUT answers the same body: that is the baseline the page keeps.
 */
export function savedLookMocks(look: Preferences = DEFAULT_PREFERENCES): MockFixture[] {
	const body = { ...goPreferences(look), updated_at: SAVED_AT };
	return [
		{ method: 'GET', path: PATH, status: 200, body },
		{ method: 'PUT', path: PATH, status: 200, body }
	];
}

/**
 * A person who never saved a look: Go answers 200 with its defaults and `updated_at: null`. The page
 * must not apply them; it saves the device's look instead (the PUT answers what it was sent).
 */
export function neverSavedLookMocks(): MockFixture[] {
	return [
		{
			method: 'GET',
			path: PATH,
			status: 200,
			body: { ...goPreferences(DEFAULT_PREFERENCES), updated_at: null }
		},
		{
			method: 'PUT',
			path: PATH,
			status: 200,
			body: { ...goPreferences(DEFAULT_PREFERENCES), updated_at: SAVED_AT }
		}
	];
}

/**
 * While a password change is pending Go admits only capabilities and change-password: both routes of
 * the saved look answer 403 `password_change_required`, and the page treats that as "no server copy".
 */
export function passwordChangePendingLookMocks(): MockFixture[] {
	const body = { error: 'password_change_required' };
	return [
		{ method: 'GET', path: PATH, status: 403, body },
		{ method: 'PUT', path: PATH, status: 403, body }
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

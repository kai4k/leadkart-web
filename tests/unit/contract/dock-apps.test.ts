/**
 * The shell specs read the app catalogue from one list (`tests/e2e/helpers/dock-apps.ts`): it is the catalogue
 * the dock and the tab bar draw from, so an app added to `APPS` fails here until the specs know it (HP-5).
 */
import { describe, expect, it } from 'vitest';
import { APPS } from '#lib/config/nav.ts';
import { DOCK_APP_KEYS, MORE_SHEET_APPS, TAB_BAR_KEYS } from '../../e2e/helpers/dock-apps.ts';

describe('the shell specs know the app catalogue', () => {
	it('every app, in catalogue order', () => {
		expect([...DOCK_APP_KEYS]).toEqual(APPS.map((a) => a.key));
	});

	it('the tab bar: the four highest phone priorities, then More in priority order', () => {
		const byPriority = [...APPS].sort((a, b) => b.phonePriority - a.phonePriority);
		expect([...TAB_BAR_KEYS]).toEqual(byPriority.slice(0, 4).map((a) => a.key));
		expect([...MORE_SHEET_APPS]).toEqual(byPriority.slice(4).map((a) => a.label));
	});
});

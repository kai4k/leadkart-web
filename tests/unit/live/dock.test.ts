import { describe, expect, it } from 'vitest';
import { APPS as NAV_APPS } from '#lib/config/nav.ts';
import { APPS } from '../../live/dock.ts';

/** The live suite walks the Super Admin's dock: the whole app catalogue, in the catalogue's order, labelled alike. */
describe('the live suite dock list', () => {
	it('is the app catalogue of src/lib/config/nav.ts', () => {
		expect(APPS.map((a) => a.key)).toEqual(NAV_APPS.map((a) => a.key));
		expect(APPS.map((a) => a.label)).toEqual(NAV_APPS.map((a) => a.label));
	});
});

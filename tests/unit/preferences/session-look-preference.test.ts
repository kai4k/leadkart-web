/**
 * The look Go last answered, kept per tab for the next page load: only for the person it was kept for, and only when
 * every axis is a legal value (anything else means "read Go again").
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { readKnownLook, rememberLook } from '#lib/features/preferences/session-look-preference.ts';
import {
	DEFAULT_PREFERENCES,
	serverPart,
	type ServerPreferences
} from '#lib/features/preferences/schema.ts';

// what Go holds: the six axes of its contract (the single-key shortcuts are the device's)
const OCEAN: ServerPreferences = serverPart({
	...DEFAULT_PREFERENCES,
	palette: 'ocean',
	mode: 'dark'
});

beforeEach(() => window.sessionStorage.clear());

describe('the kept look', () => {
	it("gives back the look kept for this person, and nothing for another person's", () => {
		expect(readKnownLook('p1')).toBeNull();
		rememberLook('p1', OCEAN);
		expect(readKnownLook('p1')).toEqual(OCEAN);
		expect(readKnownLook('p2')).toBeNull();
	});

	it('a value that is not a legal look is not trusted', () => {
		window.sessionStorage.setItem(
			'lk_read:preferences',
			JSON.stringify({ person: 'p1', look: { ...OCEAN, palette: 'neon' } })
		);
		expect(readKnownLook('p1')).toBeNull();
		window.sessionStorage.setItem('lk_read:preferences', 'p1');
		expect(readKnownLook('p1')).toBeNull();
	});

	it('keeps only the six axes Go holds', () => {
		window.sessionStorage.setItem(
			'lk_read:preferences',
			JSON.stringify({ person: 'p1', look: { ...OCEAN, extra: 'x' } })
		);
		expect(readKnownLook('p1')).toEqual(OCEAN);
	});
});

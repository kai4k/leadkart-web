/**
 * "Single-key shortcuts" (WCAG 2.1.4, review B I5): a look setting, on by default, in the `lk_ui` cookie and on
 * `<html data-shortcuts>`. Go's preferences resource has no field for it yet: the device keeps it, and the sync sends
 * and compares only what Go holds.
 */
import { describe, expect, it, vi } from 'vitest';
import {
	decodePreferences,
	encodePreferences,
	htmlAttributes
} from '#lib/features/preferences/codec.ts';
import {
	DEFAULT_PREFERENCES,
	type Preferences,
	type ServerPreferences
} from '#lib/features/preferences/schema.ts';
import { preferencesToWire } from '#lib/features/preferences/api.ts';
import { createPreferences } from '#lib/features/preferences/store.svelte.ts';
import { createPreferencesSync } from '#lib/features/preferences/sync.ts';
import type { PreferencesStorage } from '#lib/features/preferences/storage.ts';
import { CUSTOMIZER_GROUPS } from '#lib/layouts/customizer-config.ts';
import { singleKeysOn } from '#lib/utils/typing-target.ts';

describe('the single-key shortcuts setting', () => {
	it('is on by default, kept in the cookie and written to <html data-shortcuts>', () => {
		expect(DEFAULT_PREFERENCES.shortcuts).toBe('on');
		const off: Preferences = { ...DEFAULT_PREFERENCES, shortcuts: 'off' };
		expect(decodePreferences(encodePreferences(off)).shortcuts).toBe('off');
		expect(htmlAttributes(off)).toContain('data-shortcuts="off"');
	});

	it('the shortcuts read <html data-shortcuts>', () => {
		document.documentElement.setAttribute('data-shortcuts', 'off');
		expect(singleKeysOn()).toBe(false);
		document.documentElement.setAttribute('data-shortcuts', 'on');
		expect(singleKeysOn()).toBe(true);
		document.documentElement.removeAttribute('data-shortcuts');
		expect(singleKeysOn()).toBe(true);
	});

	it('the Look and feel panel offers it, On or Off', () => {
		const group = CUSTOMIZER_GROUPS.find((g) => g.key === 'shortcuts');
		expect(group?.options.map((o) => o.value)).toEqual(['on', 'off']);
	});

	it("is not sent to Go, whose preferences resource has no field for it (Go's contract)", () => {
		const off: Preferences = { ...DEFAULT_PREFERENCES, shortcuts: 'off' };
		expect(preferencesToWire(off)).not.toHaveProperty('shortcuts');
	});

	it('a server read keeps the device setting, and changing it changes nothing Go holds: no PUT', async () => {
		vi.useFakeTimers();
		// the device has them off; Go's answer (as a test feeds it) says nothing it may apply about them
		let cookie: Preferences = { ...DEFAULT_PREFERENCES, shortcuts: 'off' };
		const storage = {
			read: () => cookie,
			write: (p: Preferences) => void (cookie = p)
		} satisfies PreferencesStorage;
		const store = createPreferences(cookie, storage, () => null);
		const save = vi.fn((p: ServerPreferences) => Promise.resolve(p));
		const sync = createPreferencesSync({
			store,
			load: () =>
				Promise.resolve({
					look: { ...DEFAULT_PREFERENCES, palette: 'ocean' },
					savedAt: '2026-11-20T10:00:00Z'
				}),
			save,
			serverCopy: () => true,
			onError: vi.fn(),
			debounceMs: 10
		});
		await sync.pull();
		expect(store.palette).toBe('ocean');
		expect(store.shortcuts).toBe('off');
		store.set({ shortcuts: 'on' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(50);
		expect(save).not.toHaveBeenCalled();
		expect(store.shortcuts).toBe('on');
		sync.dispose();
		vi.useRealTimers();
	});
});

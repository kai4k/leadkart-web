/**
 * The saved look is read once per sign-in session (this tab), not on every page load: the `lk_ui` cookie already carries
 * the look, and each read is a call against Go's per-member rate limit (429). Saving on change is unchanged.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPreferences } from '#lib/features/preferences/store.svelte.ts';
import { createPreferencesSync } from '#lib/features/preferences/sync.ts';
import { DEFAULT_PREFERENCES, type Preferences } from '#lib/features/preferences/schema.ts';

const OCEAN: Preferences = { ...DEFAULT_PREFERENCES, palette: 'ocean' };

function setup(done: boolean, load = vi.fn(() => Promise.resolve({ look: OCEAN, savedAt: 'x' }))) {
	const store = createPreferences(
		DEFAULT_PREFERENCES,
		{ read: () => DEFAULT_PREFERENCES, write: vi.fn() },
		() => null
	);
	const save = vi.fn((p: Preferences) => Promise.resolve(p));
	const session = { done: vi.fn(() => done), mark: vi.fn() };
	const sync = createPreferencesSync({
		store,
		load,
		save,
		serverCopy: () => true,
		onError: vi.fn(),
		session,
		debounceMs: 100
	});
	return { store, load, save, session, sync };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('preferences sync: once per session', () => {
	it('the first load of a session reads and marks the session', async () => {
		const { sync, load, session } = setup(false);
		await sync.pull();
		expect(load).toHaveBeenCalledTimes(1);
		expect(session.mark).toHaveBeenCalledTimes(1);
	});

	it('a later load in the same session reads nothing: no GET', async () => {
		const { sync, load, session } = setup(true);
		await sync.pull();
		expect(load).not.toHaveBeenCalled();
		expect(session.mark).not.toHaveBeenCalled();
	});

	it('a failed read does not mark the session: the next load tries again', async () => {
		const { sync, session } = setup(
			false,
			vi.fn(() => Promise.reject(new Error('down')))
		);
		await sync.pull();
		expect(session.mark).not.toHaveBeenCalled();
	});

	it('without the read, a change in the panel is still saved (the cookie look is the baseline)', async () => {
		const { sync, store, save, load } = setup(true);
		await sync.pull();
		store.set({ ...DEFAULT_PREFERENCES, palette: 'coral' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(200);
		expect(load).not.toHaveBeenCalled();
		expect(save).toHaveBeenCalledTimes(1);
		expect(save.mock.calls[0]![0].palette).toBe('coral');
	});
});

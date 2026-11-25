import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPreferences } from '#lib/features/preferences/store.svelte.ts';
import { createPreferencesSync } from '#lib/features/preferences/sync.ts';
import { DEFAULT_PREFERENCES, type Preferences } from '#lib/features/preferences/schema.ts';
import type { PreferencesStorage } from '#lib/features/preferences/storage.ts';
import { AuthError } from '#lib/api/errors.ts';

const SERVER: Preferences = {
	...DEFAULT_PREFERENCES,
	palette: 'ocean',
	mode: 'dark',
	autoHideDock: 'on'
};

function setup(over: { impersonating?: boolean; server?: Preferences } = {}) {
	const storage = {
		read: vi.fn(() => DEFAULT_PREFERENCES),
		write: vi.fn()
	} satisfies PreferencesStorage;
	const store = createPreferences(DEFAULT_PREFERENCES, storage, () => null);
	let impersonating = over.impersonating ?? false;
	const load = vi.fn(() => Promise.resolve(over.server ?? DEFAULT_PREFERENCES));
	const save = vi.fn((p: Preferences) => Promise.resolve(p));
	const onError = vi.fn();
	const sync = createPreferencesSync({
		store,
		load,
		save,
		impersonating: () => impersonating,
		onError,
		debounceMs: 500
	});
	return {
		storage,
		store,
		load,
		save,
		onError,
		sync,
		setImpersonating: (v: boolean) => (impersonating = v)
	};
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('preferences sync: after sign-in', () => {
	it('server prefs that differ from the cookie are applied and written to the cookie', async () => {
		const { sync, store, storage } = setup({ server: SERVER });
		await sync.pull();
		expect(store.all).toEqual(SERVER);
		expect(storage.write).toHaveBeenCalledWith(SERVER);
	});

	it('server prefs equal to the cookie change nothing and write nothing', async () => {
		const { sync, storage, save } = setup();
		await sync.pull();
		expect(storage.write).not.toHaveBeenCalled();
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('what the server just gave is not sent back', async () => {
		const { sync, save } = setup({ server: SERVER });
		await sync.pull();
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('a failed read leaves the cookie look alone and says nothing', async () => {
		const { sync, load, store, onError } = setup();
		load.mockRejectedValueOnce(new Error('down'));
		await sync.pull();
		expect(store.all).toEqual(DEFAULT_PREFERENCES);
		expect(onError).not.toHaveBeenCalled();
	});

	it('a change made while the read was in flight wins over the server copy and is saved', async () => {
		const { sync, load, store, save } = setup({ server: SERVER });
		let release: (p: Preferences) => void = () => {};
		load.mockImplementationOnce(() => new Promise<Preferences>((r) => (release = r)));
		const pulling = sync.pull();
		store.set({ density: 'compact' });
		release(SERVER);
		await pulling;
		expect(store.density).toBe('compact');
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledWith({ ...DEFAULT_PREFERENCES, density: 'compact' });
	});
});

describe('preferences sync: a change in the panel', () => {
	it('saves all six axes once, after the debounce, however many changes came', async () => {
		const { sync, store, save } = setup();
		await sync.pull();
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(200);
		store.set({ palette: 'coral' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(499);
		expect(save).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith({ ...DEFAULT_PREFERENCES, mode: 'dark', palette: 'coral' });
	});

	it('does nothing until the read has finished (no baseline to compare with)', async () => {
		const { sync, store, save } = setup();
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('a failed save reports the error', async () => {
		const { sync, store, save, onError } = setup();
		await sync.pull();
		const boom = new Error('down');
		save.mockRejectedValueOnce(boom);
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		expect(onError).toHaveBeenCalledWith(boom);
	});

	it('the cookie keeps the change even when the save fails', async () => {
		const { sync, store, save, storage } = setup();
		await sync.pull();
		save.mockRejectedValueOnce(new Error('down'));
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		expect(storage.write).toHaveBeenCalledWith({ ...DEFAULT_PREFERENCES, mode: 'dark' });
	});
});

describe('preferences sync: while impersonating', () => {
	it('does not read from the server at all', async () => {
		const { sync, load, store } = setup({ impersonating: true, server: SERVER });
		await sync.pull();
		expect(load).not.toHaveBeenCalled();
		expect(store.all).toEqual(DEFAULT_PREFERENCES);
	});

	it('does not save, and shows no error: the cookie alone keeps the change', async () => {
		const { sync, store, save, onError, storage, setImpersonating } = setup();
		await sync.pull();
		setImpersonating(true);
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		expect(storage.write).toHaveBeenCalledWith({ ...DEFAULT_PREFERENCES, mode: 'dark' });
	});

	it('impersonation that began in another tab (Go answers 403 impersonation_not_allowed) is not an error', async () => {
		const { sync, store, save, onError } = setup();
		await sync.pull();
		const refused = new AuthError(403);
		refused.code = 'impersonation_not_allowed';
		save.mockRejectedValueOnce(refused);
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		expect(onError).not.toHaveBeenCalled();
	});

	it('dispose cancels a save that is waiting', async () => {
		const { sync, store, save } = setup();
		await sync.pull();
		store.set({ mode: 'dark' });
		sync.changed();
		sync.dispose();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});
});

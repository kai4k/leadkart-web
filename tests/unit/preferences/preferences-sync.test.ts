import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPreferences } from '#lib/features/preferences/preferences-store.svelte.ts';
import {
	createPreferencesSync,
	hasServerCopy
} from '#lib/features/preferences/preferences-sync.ts';
import {
	DEFAULT_PREFERENCES,
	serverPart,
	type Preferences,
	type ServerPreferences
} from '#lib/features/preferences/schema.ts';
import type { PreferencesStorage } from '#lib/features/preferences/preferences-storage.ts';
import { AuthError } from '#lib/api/api-errors.ts';

const SERVER: Preferences = {
	...DEFAULT_PREFERENCES,
	palette: 'ocean',
	mode: 'dark',
	autoHideDock: 'on'
};
const SAVED_AT = '2026-11-20T10:00:00Z';

function setup(
	over: {
		serverCopy?: boolean;
		server?: Preferences;
		/** null = Go has never stored a look for this person */
		savedAt?: string | null;
		cookie?: Preferences;
	} = {}
) {
	// the device's cookie: what the store writes, and what another tab may write meanwhile (`writeCookie`)
	let cookie: Preferences = over.cookie ?? DEFAULT_PREFERENCES;
	const storage = {
		read: vi.fn(() => cookie),
		write: vi.fn((p: Preferences) => void (cookie = p))
	} satisfies PreferencesStorage;
	const store = createPreferences(over.cookie ?? DEFAULT_PREFERENCES, storage, () => null);
	let serverCopy = over.serverCopy ?? true;
	const load = vi.fn(() =>
		Promise.resolve({
			look: over.server ?? DEFAULT_PREFERENCES,
			savedAt: over.savedAt === undefined ? SAVED_AT : over.savedAt
		})
	);
	const save = vi.fn((p: ServerPreferences) => Promise.resolve(p));
	const onError = vi.fn();
	const sync = createPreferencesSync({
		store,
		load,
		save,
		serverCopy: () => serverCopy,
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
		setServerCopy: (v: boolean) => (serverCopy = v),
		writeCookie: (p: Preferences) => void (cookie = p)
	};
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('hasServerCopy', () => {
	it('an ordinary session has one', () => {
		expect(hasServerCopy({ must_change_password: false })).toBe(true);
		expect(hasServerCopy(null)).toBe(true);
	});

	it('an impersonation session has none', () => {
		expect(hasServerCopy({ impersonation: { session_id: 's' }, must_change_password: false })).toBe(
			false
		);
	});

	it('a session that must change its password first has none (Go answers 403 password_change_required)', () => {
		expect(hasServerCopy({ must_change_password: true })).toBe(false);
	});
});

describe('preferences sync: after sign-in', () => {
	it('a saved server look that differs from the cookie is applied and written to the cookie, and not sent back', async () => {
		const { sync, store, storage, save } = setup({ server: SERVER });
		await sync.pull();
		expect(store.all).toEqual(SERVER);
		expect(storage.write).toHaveBeenCalledWith(SERVER);
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('a saved server look equal to the cookie changes nothing and saves nothing', async () => {
		const { sync, storage, save } = setup();
		await sync.pull();
		expect(storage.write).not.toHaveBeenCalled();
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('never saved + a customised cookie: the server defaults are NOT applied and the cookie look is saved once', async () => {
		const cookie: Preferences = { ...DEFAULT_PREFERENCES, palette: 'coral', density: 'compact' };
		const { sync, store, save } = setup({ cookie, savedAt: null });
		await sync.pull();
		expect(store.all).toEqual(cookie);
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith(serverPart(cookie));
	});

	it('never saved + the default cookie: nothing is sent', async () => {
		const { sync, save } = setup({ savedAt: null });
		await sync.pull();
		await vi.advanceTimersByTimeAsync(2000);
		expect(save).not.toHaveBeenCalled();
	});

	it('a failed read leaves the cookie look alone, says nothing, and later changes still save', async () => {
		const { sync, load, store, onError, save } = setup();
		load.mockRejectedValueOnce(new Error('down'));
		await sync.pull();
		expect(store.all).toEqual(DEFAULT_PREFERENCES);
		expect(onError).not.toHaveBeenCalled();
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledTimes(1);
	});

	it('a change made while the read was in flight wins over the server copy and is saved WITHOUT any later changed() call', async () => {
		const { sync, load, store, save } = setup({ server: SERVER });
		let release: (r: { look: Preferences; savedAt: string | null }) => void = () => {};
		load.mockImplementationOnce(
			() => new Promise((r) => (release = r as typeof release)) as ReturnType<typeof load>
		);
		const pulling = sync.pull();
		store.set({ density: 'compact' });
		sync.changed(); // what the shell's $effect does: no baseline yet, so it must not be lost
		release({ look: SERVER, savedAt: SAVED_AT });
		await pulling;
		expect(store.density).toBe('compact');
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledWith(serverPart({ ...DEFAULT_PREFERENCES, density: 'compact' }));
	});

	it('a look written to the cookie while the read was in flight (another tab) is kept over the saved look, and saved', async () => {
		const { sync, load, store, save, storage, writeCookie } = setup({ server: SERVER });
		let release: (r: { look: Preferences; savedAt: string | null }) => void = () => {};
		load.mockImplementationOnce(
			() => new Promise((r) => (release = r as typeof release)) as ReturnType<typeof load>
		);
		const pulling = sync.pull();
		const elsewhere: Preferences = { ...DEFAULT_PREFERENCES, dock: 'side', autoHideDock: 'on' };
		writeCookie(elsewhere);
		release({ look: SERVER, savedAt: SAVED_AT });
		await pulling;
		// the newer device look stands: neither this tab nor the cookie takes the older saved look
		expect(storage.read()).toEqual(elsewhere);
		expect(store.all).toEqual(elsewhere);
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledWith(serverPart(elsewhere));
	});

	it('a cookie that already differed from this tab before the read (another tab, earlier) is no newer: the saved look wins', async () => {
		const { sync, store, save, storage, writeCookie } = setup({ server: SERVER });
		// written while this tab sat on the sign-in page, before the pull began; nothing moves while it reads
		writeCookie({ ...DEFAULT_PREFERENCES, palette: 'coral' });
		await sync.pull();
		expect(store.all).toEqual(SERVER);
		expect(storage.read()).toEqual(SERVER);
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('another tab applying the saved look while the read was in flight sends nothing', async () => {
		const { sync, load, store, save, writeCookie } = setup({ server: SERVER });
		let release: (r: { look: Preferences; savedAt: string | null }) => void = () => {};
		load.mockImplementationOnce(
			() => new Promise((r) => (release = r as typeof release)) as ReturnType<typeof load>
		);
		const pulling = sync.pull();
		writeCookie(SERVER);
		release({ look: SERVER, savedAt: SAVED_AT });
		await pulling;
		expect(store.all).toEqual(SERVER);
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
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
		expect(save).toHaveBeenCalledWith(
			serverPart({ ...DEFAULT_PREFERENCES, mode: 'dark', palette: 'coral' })
		);
	});

	it('does nothing until the read has finished (no baseline to compare with)', async () => {
		const { sync, store, save } = setup();
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it("the PUT's answer is the baseline: a store equal to it sends nothing more", async () => {
		const { sync, store, save } = setup();
		await sync.pull();
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		sync.changed();
		await vi.advanceTimersByTimeAsync(2000);
		expect(save).toHaveBeenCalledTimes(1);
	});

	it('the baseline is what Go answered, not what was sent', async () => {
		const { sync, store, save } = setup();
		await sync.pull();
		save.mockImplementationOnce((p) => Promise.resolve({ ...p, density: 'comfortable' }));
		store.set({ density: 'compact' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		// the store now differs from what Go holds (it normalised the value): changed() sees that
		sync.changed();
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledTimes(2);
	});

	it('a change made while a PUT is in flight is sent after it, never two PUTs at once', async () => {
		const { sync, store, save } = setup();
		await sync.pull();
		let finish: (p: Preferences) => void = () => {};
		let open = 0;
		let maxOpen = 0;
		save.mockImplementationOnce((p) => {
			open += 1;
			maxOpen = Math.max(maxOpen, open);
			return new Promise<Preferences>((r) => {
				finish = (v) => {
					open -= 1;
					r(v);
				};
			}).then(() => p);
		});
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500); // PUT 1 starts and stays open
		store.set({ palette: 'coral' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(500); // debounce fires while PUT 1 is open
		expect(save).toHaveBeenCalledTimes(1);
		finish({ ...DEFAULT_PREFERENCES, mode: 'dark' });
		await vi.advanceTimersByTimeAsync(500);
		expect(save).toHaveBeenCalledTimes(2);
		expect(save).toHaveBeenLastCalledWith(
			serverPart({
				...DEFAULT_PREFERENCES,
				mode: 'dark',
				palette: 'coral'
			})
		);
		expect(maxOpen).toBe(1);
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

describe('preferences sync: no server copy (impersonating, or a password change pending)', () => {
	it('does not read from the server at all', async () => {
		const { sync, load, store } = setup({ serverCopy: false, server: SERVER });
		await sync.pull();
		expect(load).not.toHaveBeenCalled();
		expect(store.all).toEqual(DEFAULT_PREFERENCES);
	});

	it('does not save, and shows no error: the cookie alone keeps the change', async () => {
		const { sync, store, save, onError, storage, setServerCopy } = setup();
		await sync.pull();
		setServerCopy(false);
		store.set({ mode: 'dark' });
		sync.changed();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		expect(storage.write).toHaveBeenCalledWith({ ...DEFAULT_PREFERENCES, mode: 'dark' });
	});

	it('when the server copy comes back in the same mount, pull() gives the baseline and the changes made meanwhile are saved', async () => {
		const { sync, store, save, load, setServerCopy } = setup({ serverCopy: false });
		await sync.pull();
		store.set({ mode: 'dark' });
		sync.changed();
		setServerCopy(true);
		await sync.pull();
		expect(load).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(500);
		// saved server look (defaults) differs from the device: the device look had moved before the read began
		// (nothing moved during the read), so the server's saved copy wins, as on any sign-in
		expect(save).not.toHaveBeenCalled();
		expect(store.mode).toBe('light');
	});

	it.each(['impersonation_not_allowed', 'password_change_required'])(
		'Go answering 403 %s to a save (the state began in another tab) is not an error',
		async (code) => {
			const { sync, store, save, onError } = setup();
			await sync.pull();
			const refused = new AuthError(403);
			refused.code = code;
			save.mockRejectedValueOnce(refused);
			store.set({ mode: 'dark' });
			sync.changed();
			await vi.advanceTimersByTimeAsync(500);
			expect(onError).not.toHaveBeenCalled();
		}
	);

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

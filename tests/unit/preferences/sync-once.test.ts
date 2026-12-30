/**
 * The saved look is read once per sign-in session (this tab), not on every page load: the `lk_ui` cookie already carries
 * the look, and each read is a call against Go's per-member rate limit (429). What the session keeps is the look Go
 * last ANSWERED (the read, then each PUT), never the cookie: a later load compares the cookie with it and saves any
 * difference (a PUT that failed, a look changed while there was no server copy).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPreferences } from '#lib/features/preferences/preferences-store.svelte.ts';
import { createPreferencesSync } from '#lib/features/preferences/preferences-sync.ts';
import {
	DEFAULT_PREFERENCES,
	serverPart,
	type Preferences,
	type ServerPreferences
} from '#lib/features/preferences/schema.ts';

const OCEAN: Preferences = { ...DEFAULT_PREFERENCES, palette: 'ocean' };
const CORAL: Preferences = { ...DEFAULT_PREFERENCES, palette: 'coral' };

function setup(
	known: Preferences | null,
	opts: {
		cookie?: Preferences;
		load?: () => Promise<{ look: Preferences; savedAt: string | null }>;
		save?: (p: ServerPreferences) => Promise<ServerPreferences>;
	} = {}
) {
	const cookie = opts.cookie ?? DEFAULT_PREFERENCES;
	const store = createPreferences(cookie, { read: () => cookie, write: vi.fn() }, () => null);
	const load = vi.fn(opts.load ?? (() => Promise.resolve({ look: OCEAN, savedAt: 'x' })));
	const save = vi.fn(opts.save ?? ((p: ServerPreferences) => Promise.resolve(p)));
	const onError = vi.fn();
	const session = { known: vi.fn(() => known), remember: vi.fn() };
	const sync = createPreferencesSync({
		store,
		load,
		save,
		serverCopy: () => true,
		onError,
		session,
		debounceMs: 100
	});
	return { store, load, save, session, sync, onError };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('preferences sync: once per session', () => {
	it("the first load of a session reads, and keeps the look Go answered (not the cookie's)", async () => {
		const { sync, load, session } = setup(null);
		await sync.pull();
		expect(load).toHaveBeenCalledTimes(1);
		expect(session.remember).toHaveBeenCalledWith(serverPart(OCEAN));
	});

	it('a later load in the same session reads nothing: no GET, and no PUT when the cookie is what Go holds', async () => {
		const { sync, load, save, session } = setup(OCEAN, { cookie: OCEAN });
		await sync.pull();
		await vi.advanceTimersByTimeAsync(200);
		expect(load).not.toHaveBeenCalled();
		expect(save).not.toHaveBeenCalled();
		expect(session.remember).not.toHaveBeenCalled();
	});

	it('a failed read keeps nothing: the next load tries again', async () => {
		const { sync, session } = setup(null, { load: () => Promise.reject(new Error('down')) });
		await sync.pull();
		expect(session.remember).not.toHaveBeenCalled();
	});

	it('without the read, a change in the panel is still saved, and the answer is kept', async () => {
		const { sync, store, save, load, session } = setup(DEFAULT_PREFERENCES);
		await sync.pull();
		store.set(CORAL);
		sync.changed();
		await vi.advanceTimersByTimeAsync(200);
		expect(load).not.toHaveBeenCalled();
		expect(save).toHaveBeenCalledTimes(1);
		expect(save.mock.calls[0]![0].palette).toBe('coral');
		expect(session.remember).toHaveBeenLastCalledWith(serverPart(CORAL));
	});

	it('a PUT that failed is not kept: the next load finds the cookie ahead of Go and saves it (RR-M1)', async () => {
		const first = setup(null, { save: () => Promise.reject(new Error('down')) });
		await first.sync.pull();
		first.store.set(CORAL);
		first.sync.changed();
		await vi.advanceTimersByTimeAsync(200);
		expect(first.onError).toHaveBeenCalledTimes(1);
		expect(first.session.remember).toHaveBeenCalledTimes(1); // the read's answer only
		first.sync.dispose();

		// the next page load: the cookie carries coral, the session still knows Go holds ocean
		const next = setup(OCEAN, { cookie: CORAL });
		await next.sync.pull();
		await vi.advanceTimersByTimeAsync(200);
		expect(next.load).not.toHaveBeenCalled();
		expect(next.save).toHaveBeenCalledTimes(1);
		expect(next.save.mock.calls[0]![0].palette).toBe('coral');
	});

	it('a look changed while there was no server copy (cookie only) is saved once the copy is back', async () => {
		// Go last answered the default look; an impersonation changed the cookie to coral; this load has the copy again
		const { sync, save } = setup(DEFAULT_PREFERENCES, { cookie: CORAL });
		await sync.pull();
		await vi.advanceTimersByTimeAsync(200);
		expect(save).toHaveBeenCalledTimes(1);
		expect(save.mock.calls[0]![0].palette).toBe('coral');
	});
});

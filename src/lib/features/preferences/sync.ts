import { isApiError } from '#lib/api/errors.ts';
import { PREFERENCE_KEYS, type Preferences } from './schema';
import type { PreferencesStore } from './store.svelte';

/** Go's answer to either route while a person is impersonated: the saved look is the person's own. */
const IMPERSONATION_REFUSED = 'impersonation_not_allowed';

export interface PreferencesSyncOptions {
	store: PreferencesStore;
	load: () => Promise<Preferences>;
	save: (p: Preferences) => Promise<Preferences>;
	/** Read at the moment of each call: impersonation can start or end while the page is open. */
	impersonating: () => boolean;
	onError: (err: unknown) => void;
	debounceMs?: number;
}

export interface PreferencesSync {
	/** After sign-in: the server's saved look, when it differs from the device's, is applied (and written to the cookie). */
	pull(): Promise<void>;
	/** Call whenever the store's values may have moved: saves them, debounced, when they differ from the server's copy. */
	changed(): void;
	dispose(): void;
}

const SAVE_DEBOUNCE_MS = 600;

function same(a: Preferences, b: Preferences): boolean {
	return PREFERENCE_KEYS.every((k) => a[k] === b[k]);
}

/**
 * Keeps the person's saved look (Go) and the device's look (the `lk_ui` cookie, which the store writes
 * on every change and which stays the first-paint source) in step. The cookie always changes at once;
 * the server copy follows, fire-and-forget. While impersonating there is no server copy to read or
 * write (Go refuses both): the cookie alone, and no error shown.
 */
export function createPreferencesSync(opts: PreferencesSyncOptions): PreferencesSync {
	const { store, load, save, impersonating, onError } = opts;
	const debounceMs = opts.debounceMs ?? SAVE_DEBOUNCE_MS;
	/** The look the server is known to hold; null until the first read has finished. */
	let synced: Preferences | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;

	function cancel(): void {
		if (timer !== null) clearTimeout(timer);
		timer = null;
	}

	async function flush(): Promise<void> {
		timer = null;
		if (impersonating()) return;
		const sending = store.all;
		try {
			await save(sending);
			synced = sending;
		} catch (err) {
			// the person was impersonated in another tab: the same "cookie only" rule, not a failure
			if (isApiError(err) && err.code === IMPERSONATION_REFUSED) return;
			onError(err);
		}
	}

	return {
		async pull() {
			if (impersonating()) return;
			const before = store.all;
			let server: Preferences;
			try {
				server = await load();
			} catch {
				// no server copy to compare with: the device's look stands, and later changes still save
				synced = before;
				return;
			}
			synced = server;
			// a change made while the read was in flight is newer than the server's copy: it wins and is saved
			if (!same(store.all, before)) return;
			if (!same(server, before)) store.set(server);
		},
		changed() {
			if (synced === null) return;
			cancel();
			if (same(store.all, synced)) return;
			timer = setTimeout(() => void flush(), debounceMs);
		},
		dispose: cancel
	};
}

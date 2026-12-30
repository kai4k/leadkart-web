import { isApiError } from '#lib/api/api-errors.ts';
import { offers } from '#lib/api/impersonation-offered-actions.ts';
import { getServerPreferences, saveServerPreferences, type SavedLook } from './api';
import { SERVER_PREFERENCE_KEYS, serverPart, type ServerPreferences } from './schema';
import type { PreferencesStore } from './preferences-store.svelte';

/** Go's answers to either route while there is no server copy for this session: the cookie alone keeps the look. */
const NO_SERVER_COPY = new Set(['impersonation_not_allowed', 'password_change_required']);

/**
 * Does this session have a saved look on the server? Not while impersonating (the saved look is the
 * person's own: Go refuses the resource for that token) and not while a password change is pending (Go
 * refuses every route but change-password). Read from the SSR-loaded capabilities.
 */
export function hasServerCopy(
	caps: { impersonation?: unknown; must_change_password?: boolean } | null | undefined
): boolean {
	return (
		offers(caps, 'GET /v1/auth/me/preferences') &&
		offers(caps, 'PUT /v1/auth/me/preferences') &&
		caps?.must_change_password !== true
	);
}

export interface PreferencesSyncOptions {
	store: PreferencesStore;
	/** Defaults to the gateway. */
	load?: () => Promise<SavedLook>;
	/** Defaults to the gateway; answers what Go stored. */
	save?: (p: ServerPreferences) => Promise<ServerPreferences>;
	/**
	 * Is there a server copy for this session? False while impersonating (the saved look is the person's
	 * own) and while a password change is pending (Go refuses every route but change-password). Read at
	 * the moment of each call: either can start or end while the page is open.
	 */
	serverCopy: () => boolean;
	onError: (err: unknown) => void;
	debounceMs?: number;
	/**
	 * The saved look is read once per sign-in session, not on every page load: the `lk_ui` cookie carries the look,
	 * and each read is a call against Go's per-member rate limit. `remember` keeps the look Go last ANSWERED (the read,
	 * then each PUT); `known` gives it back on a later load, where it is the baseline instead of a read, so any
	 * difference from the cookie (a PUT that failed, a look changed while there was no server copy) is saved.
	 *
	 * Trade-off: a look changed on another device is adopted by a new tab (a new session read), not by this one.
	 */
	session?: { known(): ServerPreferences | null; remember(look: ServerPreferences): void };
}

export interface PreferencesSync {
	/**
	 * Once the shell opens: reads the saved look. Saved and the device did not move meanwhile: the server
	 * wins (applied, and written to the cookie). Never saved: the server's defaults are not applied, and
	 * the device's look is saved if it is not those defaults.
	 */
	pull(): Promise<void>;
	/** Call whenever the store's values may have moved: saves them, debounced, when they differ from the server's copy. */
	changed(): void;
	dispose(): void;
}

const SAVE_DEBOUNCE_MS = 600;

/** The same look as far as Go holds it: an axis Go has no field for (the single-key shortcuts) is the device's. */
function same(a: ServerPreferences, b: ServerPreferences): boolean {
	return SERVER_PREFERENCE_KEYS.every((k) => a[k] === b[k]);
}

/**
 * Keeps the person's saved look (Go) and the device's look (the `lk_ui` cookie, which the store writes
 * on every change and which stays the first-paint source) in step. The cookie always changes at once;
 * the server copy follows, fire-and-forget, one PUT at a time. Without a server copy there is nothing
 * to read or write: the cookie alone, and no error shown.
 */
export function createPreferencesSync(opts: PreferencesSyncOptions): PreferencesSync {
	const { store, serverCopy, onError } = opts;
	const load = opts.load ?? (() => getServerPreferences());
	const save = opts.save ?? ((p: ServerPreferences) => saveServerPreferences(p));
	const debounceMs = opts.debounceMs ?? SAVE_DEBOUNCE_MS;
	/** The look the server is known to hold; null until the first read has finished. */
	let synced: ServerPreferences | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;
	let sending = false;
	let disposed = false;

	function cancel(): void {
		if (timer !== null) clearTimeout(timer);
		timer = null;
	}

	/** The one place a save is planned: whenever the store differs from what the server holds. */
	function schedule(): void {
		cancel();
		if (disposed || synced === null || !serverCopy()) return;
		if (same(store.all, synced)) return;
		timer = setTimeout(() => void flush(), debounceMs);
	}

	async function flush(): Promise<void> {
		timer = null;
		// one PUT at a time: the one in flight plans the next when it settles
		if (sending || !serverCopy()) return;
		const body = serverPart(store.all);
		sending = true;
		let stored: ServerPreferences | null = null;
		try {
			// the answer is what Go holds now: the baseline
			stored = serverPart(await save(body));
			synced = stored;
			opts.session?.remember(stored);
		} catch (err) {
			// no server copy after all (another tab impersonated, or the password change began): not a failure
			if (!(isApiError(err) && err.code !== undefined && NO_SERVER_COPY.has(err.code)))
				onError(err);
		} finally {
			sending = false;
		}
		// only a change made while the PUT was in flight (a failure never retries by itself)
		if (stored !== null && !same(store.all, body)) schedule();
	}

	return {
		async pull() {
			if (!serverCopy()) return;
			const before = store.all;
			// the device's look (the cookie) as the read starts: only a move from it is newer than the saved look
			const device = store.stored();
			const known = opts.session?.known() ?? null;
			if (known !== null) {
				// read earlier in this session: the look Go last answered is the baseline, and the cookie's difference
				// from it (a PUT that failed, a change made without a server copy) is saved
				synced = known;
				schedule();
				return;
			}
			let read: SavedLook | null = null;
			try {
				read = await load();
				read = { ...read, look: serverPart(read.look) };
				opts.session?.remember(read.look);
			} catch {
				// no server copy to compare with: the device's look stands, and later changes still save
			}
			if (disposed) return;
			if (read === null) synced = serverPart(before);
			else {
				synced = read.look;
				const now = store.stored();
				if (!same(now, device))
					// the device's look (the cookie) moved while the read was in flight (another tab, a cookie just set):
					// the newer look stands, in this tab too, never overwritten by the older saved one, and is saved below
					store.set(now);
				// saved, and nobody touched the look while the read was in flight: the server wins
				else if (read.savedAt !== null && same(store.all, before) && !same(read.look, before))
					store.set(serverPart(read.look));
			}
			// never saved, or changed in flight: the device look differs from the baseline and is saved
			schedule();
		},
		changed: schedule,
		dispose() {
			disposed = true;
			cancel();
		}
	};
}

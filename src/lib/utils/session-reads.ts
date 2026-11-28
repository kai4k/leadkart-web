/**
 * What this tab has already asked the server in this sign-in session, so a full page load (a new document, a fresh
 * query client) does not ask again. Each ask is a call against Go's per-member rate limit, and a person moving
 * through the screens loads a page every few seconds.
 *
 * `sessionStorage`: per tab, gone with the tab, never shared. The value is only what the SERVER answered (or a stamp
 * that it did), never a decision of the client. Cleared with the rest of the person's browser state
 * (`clearUserBrowserState`), so a sign-out or another person starts clean. Storage can be unavailable (privacy
 * mode): every call then does nothing and the page asks, as before.
 */
const PREFIX = 'lk_read:';

export function readSessionRead(name: string): string | null {
	try {
		return window.sessionStorage.getItem(PREFIX + name);
	} catch {
		return null;
	}
}

export function writeSessionRead(name: string, value: string): void {
	try {
		window.sessionStorage.setItem(PREFIX + name, value);
	} catch {
		/* best effort: the next load asks again */
	}
}

/** One read is no longer the server's answer (a write to it is under way): the next load asks. */
export function removeSessionRead(name: string): void {
	try {
		window.sessionStorage.removeItem(PREFIX + name);
	} catch {
		/* best effort */
	}
}

export function clearSessionReads(): void {
	try {
		const store = window.sessionStorage;
		for (const key of Object.keys(store)) if (key.startsWith(PREFIX)) store.removeItem(key);
	} catch {
		/* best effort */
	}
}

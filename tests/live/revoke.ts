/** The part of a Playwright storage state this reads. */
export interface SavedCookies {
	cookies: ReadonlyArray<{ name: string; value: string; domain: string }>;
}

/**
 * Signs the saved session out through the app's own BFF route (`POST /auth/logout`, which revokes the refresh
 * token at Go and clears the cookies), so deleting the saved state does not leave a live refresh token behind.
 * Throws when the app does not answer ok; the caller reports that as a session left active.
 */
export async function revokeSession(
	state: SavedCookies,
	baseURL: string,
	send: typeof fetch = fetch
): Promise<void> {
	const host = new URL(baseURL).hostname;
	const mine = state.cookies.filter((c) => c.domain.replace(/^\./, '') === host);
	if (mine.length === 0) return;
	const csrf = mine.find((c) => c.name === 'lk_csrf')?.value;
	const response = await send(`${baseURL}/auth/logout`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			cookie: mine.map((c) => `${c.name}=${c.value}`).join('; '),
			...(csrf ? { 'x-csrf-token': csrf } : {})
		},
		signal: AbortSignal.timeout(10_000)
	});
	if (!response.ok) throw new Error(`POST /auth/logout answered ${response.status}`);
}

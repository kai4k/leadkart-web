/**
 * The browser's own word (`Sec-Fetch-Site`) on whether a request is the app's. Undefined when it says nothing (an
 * older browser, a server-side caller): each route decides what that means. `typed` also allows `none`, an address
 * typed or bookmarked by the person.
 */
export function sameOriginSite(headers: Headers, { typed = false } = {}): boolean | undefined {
	const site = headers.get('sec-fetch-site');
	if (site === null) return undefined;
	return site === 'same-origin' || (typed && site === 'none');
}

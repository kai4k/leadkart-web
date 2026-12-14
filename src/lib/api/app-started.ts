/**
 * Whether this tab's app has started: the first page is hydrated (the root layout marks it on mount). Until then a
 * page's load runs for the hydration of what the server rendered, and its reads may only replay what the server read
 * (`first-screen.ts`); after it, the page's own queries read as they always did. Browser only: nothing marks it on
 * the server, where every load renders a first screen.
 */
let started = false;

export function markAppStarted(): void {
	started = true;
}

export function appStarted(): boolean {
	return started;
}

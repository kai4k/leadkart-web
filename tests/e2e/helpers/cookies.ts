import { expect, type BrowserContext, type Page } from '@playwright/test';

/**
 * The access cookie's 15-minute expiry: the browser simply stops sending it; the refresh cookie stays.
 *
 * `away`: a tab to take off the app first (to about:blank), for a spec whose OWN next request must be the one that meets
 * the expired session. Home goes on reading after it has drawn (cards that load their own data, a lazy card body): one of
 * those reads sent after the cookie is gone would refresh first, and when Go refuses, it ends the session and the SPA
 * takes the sign-in notice before the spec's request does (session-refresh traces: Home's `purchase/summary` and
 * `data-completeness` reads ended the session under parallel load); and in WebKit the spec's own `goto` from that busy
 * Home was cut short ("Frame load interrupted", the root-page renewal test). A spec that needs the app page (a form, a
 * `specFetch`) leaves `away` out.
 */
export async function expireAccessCookie(context: BrowserContext, away?: Page): Promise<void> {
	if (away) await away.goto('about:blank');
	await context.clearCookies({ name: 'lk_access' });
	const left = (await context.cookies()).map((c) => c.name);
	expect(left).not.toContain('lk_access');
	expect(left).toContain('lk_refresh');
}

/**
 * Assert that none of `names` is in the browser's cookie jar, polling. A response's `Set-Cookie` clear is applied by the
 * browser after the response (and, in Firefox, after the navigation that followed it has already settled), so a single
 * `context.cookies()` read right after the action can still see the old cookie and fail on a slow run.
 */
export async function expectCookiesGone(context: BrowserContext, names: string[]): Promise<void> {
	await expect
		.poll(
			async () => {
				const present = (await context.cookies()).map((c) => c.name);
				return names.filter((n) => present.includes(n));
			},
			{ message: `cookies still present: ${names.join(', ')}` }
		)
		.toEqual([]);
}

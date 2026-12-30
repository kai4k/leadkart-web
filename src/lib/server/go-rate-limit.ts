/**
 * Go refused a server-side read for asking too often: its 429, with `Retry-After` in whole seconds (Go limits every
 * signed-in member, 10 requests a second with a burst of 60). A load that meets it answers the app's own 429 with
 * Go's wait, never a 503 (nothing is broken) and never a sign-in bounce (the session is fine):
 *   - the page's response carries `Retry-After` (RFC 9110 section 10.2.3), so a client that reads it waits;
 *   - the error carries `retryAfterSeconds` (`App.Error`), so the error page says "Try again in N seconds".
 * A wait of 0 (or an HTTP-date already past) is no usable wait: the plain copy and no header. The body is never read,
 * so this drops it (`discardGoBody`); the caller just hands the response over.
 */
import { error } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import { parseRetryAfter } from '#lib/api/api-errors.ts';
import { discardGoBody } from './go-fetch.ts';

const RATE_LIMITED = 'Too many requests';

export function throwGoRateLimited(resp: Response): never {
	discardGoBody(resp);
	const retryAfterSeconds = parseRetryAfter(resp.headers.get('retry-after'));
	if (retryAfterSeconds === undefined || retryAfterSeconds <= 0) throw error(429, RATE_LIMITED);
	passOnRetryAfter(retryAfterSeconds);
	throw error(429, RATE_LIMITED, { retryAfterSeconds });
}

function passOnRetryAfter(seconds: number): void {
	try {
		getRequestEvent().setHeaders({ 'retry-after': String(seconds) });
	} catch {
		// Outside a request (a script), or another load of the same page met the limit and said it first: Kit
		// refuses a second `setHeaders` of one header. The 429 itself is what matters.
	}
}

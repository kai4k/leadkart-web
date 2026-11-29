/**
 * Go's 429 to a server-side read (a load) is the app's own 429 with Go's wait: never a 503 (nothing is broken) and
 * never a sign-in bounce (the session is fine). The page's response carries `Retry-After` and the error carries the
 * seconds, so the error page can say "Try again in N seconds".
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const event = vi.hoisted(() => ({
	setHeaders: vi.fn(),
	inRequest: true
}));
vi.mock('$app/server', () => ({
	getRequestEvent: () => {
		if (!event.inRequest) throw new Error('getRequestEvent: not inside a request');
		return { setHeaders: event.setHeaders };
	}
}));

import { throwGoRateLimited } from '#lib/server/go-rate-limit.ts';

const tooMany = (retryAfter?: string) =>
	new Response(JSON.stringify({ error: 'rate_limited' }), {
		status: 429,
		headers: retryAfter === undefined ? {} : { 'retry-after': retryAfter }
	});

const thrown = (fn: () => unknown): unknown => {
	try {
		fn();
	} catch (err) {
		return err;
	}
	throw new Error('expected a throw');
};

beforeEach(() => {
	event.setHeaders.mockReset();
	event.inRequest = true;
});

describe('throwGoRateLimited', () => {
	it('is a 429 that carries the seconds Go asked to wait', () => {
		expect(thrown(() => throwGoRateLimited(tooMany('7')))).toMatchObject({
			status: 429,
			body: { message: 'Too many requests', retryAfterSeconds: 7 }
		});
	});

	it("passes Go's wait on as the page's own Retry-After", () => {
		thrown(() => throwGoRateLimited(tooMany('7')));
		expect(event.setHeaders).toHaveBeenCalledWith({ 'retry-after': '7' });
	});

	it('without a usable Retry-After it is still a 429, with no seconds and no header', () => {
		// `0` (or an HTTP-date already past) is no wait at all: the plain copy, never "Try again in 0 seconds"
		for (const header of [undefined, 'soon', '0', 'Wed, 21 Oct 2015 07:28:00 GMT']) {
			const err = thrown(() => throwGoRateLimited(tooMany(header))) as { body: object };
			expect(err).toMatchObject({ status: 429, body: { message: 'Too many requests' } });
			expect(err.body).not.toHaveProperty('retryAfterSeconds');
		}
		expect(event.setHeaders).not.toHaveBeenCalled();
	});

	// two loads of one page can both meet the limit: Kit refuses a second `setHeaders` of the same header
	it('a header that is already set (a parallel load said it) never hides the 429', () => {
		event.setHeaders.mockImplementation(() => {
			throw new Error('"retry-after" header is already set');
		});
		expect(thrown(() => throwGoRateLimited(tooMany('3')))).toMatchObject({
			status: 429,
			body: { retryAfterSeconds: 3 }
		});
	});

	// nobody reads a refused answer's body: left unread it holds the connection until garbage collection
	it('cancels the unread body, and a cancel that fails changes nothing', () => {
		let cancelled = false;
		const body = new ReadableStream({
			cancel() {
				cancelled = true;
			}
		});
		const resp = new Response(body, { status: 429, headers: { 'retry-after': '2' } });
		expect(thrown(() => throwGoRateLimited(resp))).toMatchObject({ status: 429 });
		expect(cancelled).toBe(true);

		const failing = new Response(
			new ReadableStream({
				cancel() {
					throw new Error('cannot cancel');
				}
			}),
			{ status: 429 }
		);
		expect(thrown(() => throwGoRateLimited(failing))).toMatchObject({ status: 429 });
	});

	it('outside a request (a script) it is still the 429', () => {
		event.inRequest = false;
		expect(thrown(() => throwGoRateLimited(tooMany('3')))).toMatchObject({ status: 429 });
	});
});

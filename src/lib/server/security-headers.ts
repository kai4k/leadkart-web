/** Response headers set on every SSR / endpoint response. CSP is configured in vite.config.ts. */
export function securityHeaders(prod: boolean): Record<string, string> {
	return {
		'x-content-type-options': 'nosniff',
		'x-frame-options': 'DENY',
		'referrer-policy': 'strict-origin-when-cross-origin',
		'permissions-policy': 'camera=(), microphone=(), geolocation=()',
		...(prod ? { 'strict-transport-security': 'max-age=63072000; includeSubDomains' } : {})
	};
}

/**
 * SSR HTML carries a per-request CSP nonce and authenticated content: it must
 * never be stored by a shared cache. An explicit cache-control is kept. (`__data.json` needs no
 * rule here: SvelteKit strips the suffix before the hooks run, and sets `private, no-store` on
 * data responses itself — see runtime/server/data/index.js.)
 */
export function withHtmlNoStore(headers: Headers): Headers {
	const isPage = headers.get('content-type')?.startsWith('text/html') === true;
	if (isPage && !headers.has('cache-control')) {
		headers.set('cache-control', 'private, no-store');
	}
	return headers;
}

/** The referrer policies a route may set for itself: both stricter than the baseline. */
const TIGHTER_REFERRER = ['no-referrer', 'same-origin'];

function stamp(headers: Headers, prod: boolean): void {
	for (const [name, value] of Object.entries(securityHeaders(prod))) {
		// A route may tighten the referrer policy (the share link sends none); every other header is fixed here.
		const own = headers.get(name) ?? '';
		if (name !== 'referrer-policy' || !TIGHTER_REFERRER.includes(own)) headers.set(name, value);
	}
	withHtmlNoStore(headers);
}

/**
 * Set the baseline headers on a response. Responses from `Response.redirect()`
 * or `fetch()` have immutable headers (set throws TypeError); rebuild a mutable
 * copy in that case.
 */
export function applySecurityHeaders(response: Response, prod: boolean): Response {
	try {
		stamp(response.headers, prod);
		return response;
	} catch (err) {
		if (!(err instanceof TypeError)) throw err;
		const rebuilt = new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: new Headers(response.headers)
		});
		stamp(rebuilt.headers, prod);
		return rebuilt;
	}
}

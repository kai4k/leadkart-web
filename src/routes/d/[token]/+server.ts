/**
 * The public share link: whoever holds the token gets the PDF, signed in or not. No session: no cookie is read or
 * written (hooks skip the refresh under /d/) and Go is called with a plain fetch, so no Authorization or tenant header
 * can travel. The only thing forwarded is the client address, which Go rate-limits by. Never cached, never indexed,
 * and the token never leaves as a referrer.
 */
import type { RequestHandler } from './$types';
import { setClientAddress } from '#lib/server/client-address.ts';
import { config } from '#lib/server/config.ts';
import { plainPage } from '#lib/server/plain-page.ts';
import { upstreamTimeout } from '#lib/server/proxy.ts';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const PRIVATE = { 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' };

const gone = () => plainPage(404, 'This link has expired or was withdrawn.', PRIVATE);
const unavailable = () =>
	plainPage(503, 'The document is not available right now. Try again in a moment.', PRIVATE);

function answer(upstream: Response): Response {
	if (upstream.status === 404) return gone();
	if (upstream.status === 429) {
		const retryAfter = upstream.headers.get('retry-after');
		return plainPage(429, 'Too many requests. Try again in a minute.', {
			...PRIVATE,
			...(retryAfter === null ? {} : { 'retry-after': retryAfter })
		});
	}
	if (upstream.status !== 200) return unavailable();
	const headers = new Headers({ ...PRIVATE, 'cache-control': 'private, no-store' });
	for (const name of ['content-type', 'content-disposition']) {
		const value = upstream.headers.get(name);
		if (value !== null) headers.set(name, value);
	}
	return new Response(upstream.body, { headers });
}

export const GET: RequestHandler = async ({ params, request, getClientAddress }) => {
	if (!TOKEN.test(params.token)) return gone();
	const headers = new Headers();
	setClientAddress(headers, getClientAddress, request);
	const timeout = upstreamTimeout(request.signal, config.UPSTREAM_TIMEOUT_MS);
	try {
		const upstream = await fetch(`${config.GO_API_URL}/api/v1/shared-documents/${params.token}`, {
			redirect: 'manual',
			signal: timeout.signal,
			headers
		});
		return answer(upstream);
	} catch {
		return unavailable();
	} finally {
		timeout.headersReceived();
	}
};

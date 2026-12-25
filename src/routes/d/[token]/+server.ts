/**
 * The public share link: whoever holds the token gets the document, signed in or not. No session: no cookie is read or
 * written (hooks skip the refresh under /d/) and the Go call (go.ts `fetchSharedDocument`) sends no Authorization or tenant
 * header. The only thing forwarded is the client address, which Go rate-limits by. Never cached, never indexed,
 * and the token never leaves as a referrer.
 */
import type { RequestHandler } from './$types';
import { HTML_TYPES, streamFile } from '#lib/server/file-stream.ts';
import { fetchSharedDocument } from '#lib/server/go.ts';
import { plainPage } from '#lib/server/plain-page.ts';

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
	return (
		streamFile(upstream, HTML_TYPES, PRIVATE) ??
		plainPage(502, 'The document is not available right now. Try again in a moment.', PRIVATE)
	);
}

export const GET: RequestHandler = async (event) => {
	if (!TOKEN.test(event.params.token)) return gone();
	try {
		return answer(await fetchSharedDocument(event.params.token, event));
	} catch {
		return unavailable();
	}
};

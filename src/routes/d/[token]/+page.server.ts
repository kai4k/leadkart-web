/**
 * The public share link: whoever holds the token sees the document, signed in or not. No session: no cookie is read or
 * written (hooks skip the refresh under /d/) and the Go call (go-fetch.ts `fetchSharedDocument`) sends no Authorization or
 * tenant header. The only thing forwarded is the client address, which Go rate-limits by. Never cached, never indexed,
 * and the token never leaves as a referrer.
 */
import { error } from '@sveltejs/kit';
import { PrintDocument } from '#lib/api/generated/contract/documents.ts';
import { fetchSharedDocument } from '#lib/server/go-fetch.ts';
import type { PageServerLoad } from './$types';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const GONE = 'This link has expired or was withdrawn.';
const UNAVAILABLE = 'The document is not available right now. Try again in a moment.';

export const load: PageServerLoad = async (event) => {
	event.setHeaders({
		'x-robots-tag': 'noindex',
		'referrer-policy': 'no-referrer',
		'cache-control': 'private, no-store'
	});
	if (!TOKEN.test(event.params.token)) error(404, GONE);
	const upstream = await fetchSharedDocument(event.params.token, event).catch(() => null);
	if (upstream?.status === 404) error(404, GONE);
	if (upstream?.status === 429)
		error(429, {
			message: 'Too many requests. Try again in a minute.',
			retryAfterSeconds: Number(upstream.headers.get('retry-after')) || undefined
		});
	if (upstream?.status !== 200) error(503, UNAVAILABLE);
	const parsed = PrintDocument.safeParse(await upstream.json().catch(() => null));
	if (!parsed.success) error(502, UNAVAILABLE);
	return { document: parsed.data };
};

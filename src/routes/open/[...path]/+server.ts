/**
 * The one route the browser opens itself for a file Go holds: a document's PDF (Print, Download) and a stored image
 * (an `<img>`). Those requests carry the session cookie but no header of ours, so the proxy at `/api` refuses them;
 * here the checks are, in order: the address is one of two shapes, there is a session, the request is from this site,
 * and `ctx` (the page's context fingerprint) is the context the cookies name now, so a tab that was left behind never
 * shows another company's document. Only then `goFetch`. GET only; no cookie is written here; nothing is cached.
 */
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { DOCUMENT_KINDS } from '#lib/features/documents/types.ts';
import { ACCESS_COOKIE, sessionRenewalPending } from '#lib/server/cookies.ts';
import { goFetch } from '#lib/server/go.ts';
import { plainPage } from '#lib/server/plain-page.ts';
import { pageShowsContext } from '#lib/server/scope-context.ts';
import { readOperatorScope } from '#lib/server/scope.ts';

const UUID = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
const DOCUMENT = new RegExp(`^documents/(${DOCUMENT_KINDS.join('|')})/${UUID}$`);
const FILE = new RegExp(`^files/${UUID}/content$`);
const PARAMS = { variant: ['print', 'share'], disposition: ['inline', 'attachment'] };

/** Go's path for the address, or null for anything that is not exactly one of the two shapes. */
function goPath(path: string, search: URLSearchParams): string | null {
	const file = FILE.exec(path);
	if (file) return `/v1/files/${file[1]}/contents`;
	const document = DOCUMENT.exec(path);
	if (!document) return null;
	const query = new URLSearchParams();
	for (const [name, allowed] of Object.entries(PARAMS)) {
		const value = search.get(name);
		if (value === null) continue;
		if (!allowed.includes(value)) return null;
		query.set(name, value);
	}
	return `/v1/documents/${document[1]}/${document[2]}?${query}`;
}

export const GET: RequestHandler = async ({ params, url, request, cookies }) => {
	const path = goPath(params.path, url.searchParams);
	if (path === null) return plainPage(404, 'This document is not available.');
	if (!cookies.get(ACCESS_COOKIE()) && !sessionRenewalPending(cookies))
		throw redirect(303, '/signin');
	const site = request.headers.get('sec-fetch-site');
	if (site !== null && site !== 'same-origin' && site !== 'none')
		return plainPage(403, 'Open this document from LeadKart.');
	const claimed = url.searchParams.get('ctx');
	if (claimed === null || !pageShowsContext(claimed, readOperatorScope(cookies), cookies))
		return plainPage(409, 'This page is out of date. Reload it and try again.');

	let upstream: Response;
	try {
		upstream = await goFetch(cookies, path, { method: 'GET', signal: request.signal });
	} catch (err) {
		// a redirect or a 503 of goFetch's own goes on; a Go that cannot be reached is the page below
		if (!(err instanceof TypeError || (err instanceof DOMException && err.name !== 'AbortError')))
			throw err;
		return plainPage(502, 'The document could not be fetched. Try again.');
	}

	if (upstream.status === 200) {
		const headers = new Headers({
			'cache-control': 'private, no-store',
			'x-content-type-options': 'nosniff'
		});
		for (const name of ['content-type', 'content-disposition']) {
			const value = upstream.headers.get(name);
			if (value !== null) headers.set(name, value);
		}
		return new Response(upstream.body, { headers });
	}
	const code = await upstream
		.json()
		.then((body: { error?: unknown; code?: unknown }) => body.code ?? body.error)
		.catch(() => undefined);
	if (upstream.status === 404) return plainPage(404, 'This document is not available.');
	if (code === 'document_not_ready')
		return plainPage(409, 'This document is not ready to print yet.');
	if (code === 'renderer_unavailable') {
		const wait = upstream.headers.get('retry-after');
		return plainPage(
			503,
			'The document service is busy. Try again in a moment.',
			wait === null ? {} : { 'retry-after': wait }
		);
	}
	return plainPage(502, 'The document could not be fetched. Try again.');
};

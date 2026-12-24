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
import { IMAGE_TYPES, PDF_TYPES, streamFile } from '#lib/server/file-stream.ts';
import { goFetch } from '#lib/server/go.ts';
import { plainPage } from '#lib/server/plain-page.ts';
import { sameOriginSite } from '#lib/server/same-origin.ts';
import { pageShowsContext } from '#lib/server/scope-context.ts';
import { readOperatorScope } from '#lib/server/scope.ts';
import { isDateOnly } from '#lib/utils/date-only.ts';
import { isUuid } from '#lib/utils/uuid.ts';

const DOCUMENT = new RegExp(`^documents/(${DOCUMENT_KINDS.join('|')})/([^/]+)$`);
const FILE = /^files\/([^/]+)\/content$/;
const PARAMS = { variant: ['print', 'share'], disposition: ['inline', 'attachment'] };

/** Go's path and the types it may answer with, or null for anything that is not exactly one of the two shapes. */
function target(path: string, search: URLSearchParams): { go: string; types: string[] } | null {
	const file = FILE.exec(path);
	if (file && isUuid(file[1])) return { go: `/v1/files/${file[1]}/contents`, types: IMAGE_TYPES };
	const document = DOCUMENT.exec(path);
	if (!document || !isUuid(document[2])) return null;
	const query = new URLSearchParams();
	for (const [name, allowed] of Object.entries(PARAMS)) {
		const value = search.get(name);
		if (value === null) continue;
		if (!allowed.includes(value)) return null;
		query.set(name, value);
	}
	for (const name of ['from', 'to']) {
		const value = search.get(name);
		if (value === null) continue;
		if (!isDateOnly(value)) return null;
		query.set(name, value);
	}
	return { go: `/v1/documents/${document[1]}/${document[2]}?${query}`, types: PDF_TYPES };
}

export const GET: RequestHandler = async ({ params, url, request, cookies }) => {
	const wanted = target(params.path, url.searchParams);
	if (wanted === null) return plainPage(404, 'This document is not available.');
	if (!cookies.get(ACCESS_COOKIE()) && !sessionRenewalPending(cookies))
		throw redirect(303, '/signin');
	if (sameOriginSite(request.headers, { typed: true }) === false)
		return plainPage(403, 'Open this document from LeadKart.');
	const claimed = url.searchParams.get('ctx');
	if (claimed === null || !pageShowsContext(claimed, readOperatorScope(cookies), cookies))
		return plainPage(409, 'This page is out of date. Reload it and try again.');

	let upstream: Response;
	try {
		upstream = await goFetch(cookies, wanted.go, { method: 'GET', signal: request.signal });
	} catch (err) {
		// the person closed the tab: nothing to send, and nothing failed
		if (request.signal.aborted) return new Response(null, { status: 499 });
		// a redirect or a 503 of goFetch's own goes on; a Go that cannot be reached is the page below
		if (!(err instanceof TypeError || (err instanceof DOMException && err.name !== 'AbortError')))
			throw err;
		return plainPage(502, 'The document could not be fetched. Try again.');
	}

	if (upstream.status === 200) {
		return (
			streamFile(upstream, wanted.types) ??
			plainPage(502, 'The document could not be fetched. Try again.')
		);
	}
	const code = await upstream
		.json()
		.then((body: { error?: unknown; code?: unknown }) => body.code ?? body.error)
		.catch(() => undefined);
	if (upstream.status === 404) return plainPage(404, 'This document is not available.');
	if (upstream.status === 403) return plainPage(403, 'You don’t have access to this document.');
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

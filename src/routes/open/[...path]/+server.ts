/**
 * The one route the browser opens itself for a file Go holds: a stored image (an `<img>`). That request carries the
 * session cookie but no header of ours, so the proxy at `/api` refuses it; here the checks are, in order: the address
 * has the one shape, there is a session, the request is from this site, and `ctx` (the page's context fingerprint) is
 * the context the cookies name now, so a tab that was left behind never shows another company's file. Only then
 * `goFetch`. GET only; no cookie is written here; nothing is cached.
 */
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ACCESS_COOKIE, sessionRenewalPending } from '#lib/server/cookies.ts';
import { IMAGE_TYPES, streamFile } from '#lib/server/file-stream.ts';
import { goFetch } from '#lib/server/go-fetch.ts';
import { plainPage } from '#lib/server/plain-page.ts';
import { sameOriginSite } from '#lib/server/same-origin.ts';
import { pageShowsContext } from '#lib/server/scope-context.ts';
import { readOperatorScope } from '#lib/server/scope.ts';
import { isUuid } from '#lib/utils/uuid.ts';

const FILE = /^files\/([^/]+)\/content$/;

export const GET: RequestHandler = async ({ params, url, request, cookies }) => {
	const id = FILE.exec(params.path)?.[1];
	if (id === undefined || !isUuid(id)) return plainPage(404, 'This file is not available.');
	if (!cookies.get(ACCESS_COOKIE()) && !sessionRenewalPending(cookies))
		throw redirect(303, '/signin');
	if (sameOriginSite(request.headers, { typed: true }) === false)
		return plainPage(403, 'Open this file from LeadKart.');
	const claimed = url.searchParams.get('ctx');
	if (claimed === null || !pageShowsContext(claimed, readOperatorScope(cookies), cookies))
		return plainPage(409, 'This page is out of date. Reload it and try again.');

	let upstream: Response;
	try {
		upstream = await goFetch(cookies, `/v1/files/${id}/contents`, {
			method: 'GET',
			signal: request.signal
		});
	} catch (err) {
		// the person closed the tab: nothing to send, and nothing failed
		if (request.signal.aborted) return new Response(null, { status: 499 });
		// a redirect or a 503 of goFetch's own goes on; a Go that cannot be reached is the page below
		if (!(err instanceof TypeError || (err instanceof DOMException && err.name !== 'AbortError')))
			throw err;
		return plainPage(502, 'The file could not be fetched. Try again.');
	}

	if (upstream.status === 200) {
		return (
			streamFile(upstream, IMAGE_TYPES) ??
			plainPage(502, 'The file could not be fetched. Try again.')
		);
	}
	if (upstream.status === 404) return plainPage(404, 'This file is not available.');
	if (upstream.status === 403) return plainPage(403, 'You don’t have access to this file.');
	return plainPage(502, 'The file could not be fetched. Try again.');
};

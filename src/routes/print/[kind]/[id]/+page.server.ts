/**
 * A document's print page. It sits outside `(app)` so no shell prints with it, and so makes that layout's own checks:
 * a session, and no forced password change pending. `ctx` is the context fingerprint of the page the link was on: a
 * tab left behind never shows another company's document. The data is Go's; this page reads it and writes nothing.
 */
import { error, redirect } from '@sveltejs/kit';
import { PrintDocument } from '#lib/api/generated/contract/documents.ts';
import { DOCUMENT_KINDS } from '#lib/features/documents/types.ts';
import { assertRefreshReachable } from '#lib/server/auth-refresh.ts';
import { ACCESS_COOKIE, mustChangePassword } from '#lib/server/cookies.ts';
import { goFetch } from '#lib/server/go-fetch.ts';
import { pageShowsContext } from '#lib/server/scope-context.ts';
import { readOperatorScope } from '#lib/server/scope.ts';
import { isDateOnly } from '#lib/utils/date-only.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, cookies, locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!cookies.get(ACCESS_COOKIE())) {
		assertRefreshReachable(locals);
		redirect(303, `/signin?next=${encodeURIComponent(url.pathname + url.search)}`);
	}
	if (mustChangePassword(cookies)) redirect(303, '/must-change-password');
	if (!(DOCUMENT_KINDS as readonly string[]).includes(params.kind) || !isUuid(params.id))
		error(404, 'This document is not available.');
	const claimed = url.searchParams.get('ctx');
	if (claimed === null || !pageShowsContext(claimed, readOperatorScope(cookies), cookies))
		error(409, 'This page is out of date. Reload it and try again.');
	const query = new URLSearchParams();
	for (const name of ['from', 'to']) {
		const value = url.searchParams.get(name);
		if (value === null) continue;
		if (!isDateOnly(value)) error(404, 'This document is not available.');
		query.set(name, value);
	}

	const upstream = await goFetch(cookies, `/v1/documents/${params.kind}/${params.id}?${query}`, {
		method: 'GET'
	});
	if (upstream.status === 404) error(404, 'This document is not available.');
	if (upstream.status === 403) error(403, 'You don’t have access to this document.');
	if (upstream.status === 409) error(409, 'This document is not ready to print yet.');
	const parsed = PrintDocument.safeParse(await upstream.json().catch(() => null));
	if (upstream.status !== 200 || !parsed.success)
		error(502, 'The document could not be fetched. Try again.');
	return { document: parsed.data };
};

/**
 * Browser error intake: `POST /api/client-errors` `{ message, stack?, route, reference?, kind }` → 204.
 *
 * The browser's reporter (`src/hooks.client.ts`, at most 10 a page load) sends what broke; this writes it as one
 * `error` log line with `kind: "client"` (src/lib/server/client-errors.ts). No Go call, no cookie read or written, no
 * session needed (the sign-in page, the legal pages and an ended session report too: there is no `lk_csrf` before
 * sign-in). In order: same origin and a JSON body (403 / 415, sameOriginReport), 30 reports a minute per client and
 * 300 in all (429 with Retry-After), the body within its caps (400), then the log line.
 */
import type { RequestHandler } from './$types';
import {
	clientReportWait,
	logClientError,
	readClientErrorReport,
	sameOriginReport
} from '#lib/server/client-errors.ts';
import { jsonError } from '#lib/server/json-error-response.ts';

export const POST: RequestHandler = async (event) => {
	const foreign = sameOriginReport(event);
	if (foreign) return foreign;
	const wait = clientReportWait(event);
	if (wait > 0) {
		const refused = jsonError(429, 'rate_limited', 'Too many error reports');
		refused.headers.set('retry-after', String(wait));
		return refused;
	}
	const report = await readClientErrorReport(event.request);
	if (!report) return jsonError(400, 'invalid_report', 'Not an error report');
	logClientError(report, event);
	return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
};

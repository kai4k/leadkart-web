/**
 * Browser error intake: `POST /api/client-errors` `{ message, stack?, route, reference?, kind }` → 204.
 *
 * The browser's reporter (`src/hooks.client.ts`, at most 10 a page load) sends what broke; this writes it as one
 * `error` log line with `kind: "client"` (src/lib/server/client-errors.ts). No Go call, no cookie written, no session
 * needed (a sign-in page breaks too). In order: CSRF (403), 30 reports a minute per client address (429 with
 * Retry-After), the body within its caps (400), then the log line.
 */
import type { RequestHandler } from './$types';
import {
	clientReportWait,
	logClientError,
	readClientErrorReport
} from '#lib/server/client-errors.ts';
import { assertCsrf } from '#lib/server/csrf.ts';
import { jsonError } from '#lib/server/http.ts';

export const POST: RequestHandler = async (event) => {
	const csrf = assertCsrf(event);
	if (csrf) return csrf;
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

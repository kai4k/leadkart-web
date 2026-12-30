import {
	createBrowserReporter,
	type BrowserErrorInput,
	type ClientErrorReport
} from '#lib/utils/error-reporter.ts';
import { api } from './bff-client.ts';

/**
 * Sends one browser error report to the BFF (`POST /api/client-errors`) through the one transport (CSRF header,
 * context fingerprint). Its own failure is swallowed: a refused or lost report is not worth a second report.
 */
export async function reportClientError(report: ClientErrorReport): Promise<void> {
	try {
		await api.post('/client-errors', report);
	} catch {
		// a reporter never reports itself
	}
}

/**
 * The page load's reporter, sending through `reportClientError`. The hooks import this module on the first report
 * (never statically: the reporter stays off every route's first load, and a module that builds a zod schema must not
 * land in a chunk that runs before zod-jitless).
 */
export function createBrowserErrorReporter(
	send: (report: ClientErrorReport) => unknown = reportClientError
): (input: BrowserErrorInput) => void {
	return createBrowserReporter(send);
}

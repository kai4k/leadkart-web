import type { ClientErrorReport } from '#lib/utils/error-reporter.ts';
import { api } from './client.ts';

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

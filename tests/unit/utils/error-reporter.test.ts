import { describe, expect, it, vi } from 'vitest';
import {
	clientErrorReport,
	createErrorReporter,
	reportRoute,
	type ClientErrorReport
} from '#lib/utils/error-reporter.ts';

const report = (message: string): ClientErrorReport => ({
	message,
	route: '/(app)/home',
	kind: 'error'
});

describe('createErrorReporter', () => {
	it('client error reporter caps a loop at 10', () => {
		const send = vi.fn();
		const reporter = createErrorReporter({ send });
		// an effect that throws every frame, each time a little differently
		for (let i = 0; i < 500; i++) reporter.report(report(`frame ${i}`));
		expect(send).toHaveBeenCalledTimes(10);
	});

	it('drops the same message within 5 s, sends it again after', () => {
		let now = 0;
		const send = vi.fn();
		const reporter = createErrorReporter({ send, now: () => now });
		reporter.report(report('boom'));
		now = 4_999;
		reporter.report(report('boom'));
		reporter.report(report('other'));
		expect(send).toHaveBeenCalledTimes(2);
		now = 10_000;
		reporter.report(report('boom'));
		expect(send).toHaveBeenCalledTimes(3);
	});

	it('a send that throws is swallowed', () => {
		const reporter = createErrorReporter({
			send: () => {
				throw new Error('offline');
			}
		});
		expect(() => reporter.report(report('boom'))).not.toThrow();
	});
});

describe('reportRoute', () => {
	it('the route never carries a query string or an id', () => {
		expect(reportRoute('/leads/0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10?q=a@b.com#top')).toBe(
			'/leads/:id'
		);
		expect(reportRoute('/orders/1234/lines/7')).toBe('/orders/:id/lines/:id');
		expect(reportRoute('/settings/account')).toBe('/settings/account');
		expect(reportRoute('')).toBe('/');
		expect(reportRoute(`/${'a'.repeat(300)}`)).toHaveLength(200);
	});
});

describe('clientErrorReport', () => {
	it('reads an error, a rejection reason and a bare value within the caps', () => {
		const err = new Error('x'.repeat(600));
		const out = clientErrorReport(err, 'rejection', '/(app)/home');
		expect(out.kind).toBe('rejection');
		expect(out.message).toHaveLength(500);
		expect(out.route).toBe('/(app)/home');
		expect(out.stack?.length ?? 0).toBeLessThanOrEqual(4000);
		expect(clientErrorReport('plain', 'error', '/').message).toBe('plain');
		expect(clientErrorReport(undefined, 'error', '/').message).toBe('undefined');
	});

	it('carries the reference only when it is a UUID', () => {
		const ref = '0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10';
		expect(clientErrorReport(new Error('e'), 'handle', '/', ref).reference).toBe(ref);
		expect(clientErrorReport(new Error('e'), 'handle', '/', 'nope').reference).toBeUndefined();
	});
});

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/state', () => ({ page: { data: {} } }));

import { reportClientError } from '#lib/api/client-errors.ts';

const fetchMock = vi.fn();
afterEach(() => {
	fetchMock.mockReset();
	vi.unstubAllGlobals();
});

const report = { message: 'boom', route: '/(app)/home', kind: 'error' as const };

describe('reportClientError', () => {
	it('the reporter sends through the API client with the CSRF header', async () => {
		vi.stubGlobal('fetch', fetchMock);
		vi.stubGlobal('document', { cookie: 'lk_csrf=tok42' });
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		await reportClientError(report);
		expect(fetchMock).toHaveBeenCalledOnce();
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/client-errors');
		expect(init.method).toBe('POST');
		expect((init.headers as Headers).get('X-CSRF-Token')).toBe('tok42');
		expect(JSON.parse(String(init.body))).toEqual(report);
	});

	it('a failed send is swallowed and not reported', async () => {
		vi.stubGlobal('fetch', fetchMock);
		const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
		fetchMock.mockResolvedValueOnce(
			Response.json({ error: 'rate_limited', message: 'Too many' }, { status: 429 })
		);
		await expect(reportClientError(report)).resolves.toBeUndefined();
		fetchMock.mockRejectedValueOnce(new TypeError('offline'));
		await expect(reportClientError(report)).resolves.toBeUndefined();
		// one call each: no retry, no report of the reporter's own failure
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(errors).not.toHaveBeenCalled();
	});
});

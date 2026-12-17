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

describe('createBrowserErrorReporter (loaded on the first report)', () => {
	it('turns what broke into a report: the route id when Kit has one, else the scrubbed pathname', async () => {
		const { createBrowserErrorReporter } = await import('#lib/api/client-errors.ts');
		const send = vi.fn();
		const report = createBrowserErrorReporter(send);
		const reference = '0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10';
		report({
			error: new Error('a'),
			kind: 'handle',
			routeId: '/(app)/home',
			pathname: '/home',
			reference
		});
		report({ error: new Error('b'), kind: 'error', pathname: `/leads/${reference}?q=x` });
		expect(send.mock.calls.map((c) => c[0])).toMatchObject([
			{ message: 'a', kind: 'handle', route: '/(app)/home', reference },
			{ message: 'b', kind: 'error', route: '/leads/:id' }
		]);
	});

	it('keeps the reporter caps: at most 10 a page load', async () => {
		const { createBrowserErrorReporter } = await import('#lib/api/client-errors.ts');
		const send = vi.fn();
		const report = createBrowserErrorReporter(send);
		for (let i = 0; i < 50; i++)
			report({ error: new Error(`frame ${i}`), kind: 'error', pathname: '/' });
		expect(send).toHaveBeenCalledTimes(10);
	});
});

import type { HandleClientError } from '@sveltejs/kit/hooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/i18n/index.ts', () => ({ initI18n: () => {} }));
const reportClientError = vi.hoisted(() => vi.fn((_report: unknown) => Promise.resolve()));
vi.mock('#lib/api/client-errors.ts', () => ({ reportClientError }));

const { handleError } = await import('../../../src/hooks.client');

type HandleErrorInput = Parameters<HandleClientError>[0];

const event = {
	url: new URL('http://x/leads/1?q=secret'),
	route: { id: '/(app)/leads/[[id]]' }
} as unknown as HandleErrorInput['event'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('handleError (Kit 3 kind-based)', () => {
	beforeEach(() => {
		// Framework and unknown branches log; keep test output pristine.
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		reportClientError.mockClear();
	});

	it('keeps app errors (error(404, "Person not found")) on Kit defaults', () => {
		const out = handleError({
			kind: 'app',
			error: { status: 404, message: 'Person not found' },
			event
		});
		expect(out).toBeUndefined();
		expect(console.error).not.toHaveBeenCalled();
	});

	it('maps a framework 404 (route miss) to generic copy', () => {
		const out = handleError({
			kind: 'framework',
			error: { status: 404, message: 'Not Found' },
			event
		});
		expect(out).toEqual({ message: 'Page not found' });
		expect(console.error).toHaveBeenCalledOnce();
		// a missing page is a link or a typo, not a fault: never reported
		expect(reportClientError).not.toHaveBeenCalled();
	});

	it('keeps a framework non-404 4xx message', () => {
		const out = handleError({
			kind: 'framework',
			error: { status: 405, message: 'Method Not Allowed' },
			event
		});
		expect(out).toEqual({ message: 'Method Not Allowed' });
		expect(console.error).toHaveBeenCalledOnce();
	});

	it('maps a framework 500 to generic 5xx copy', () => {
		const out = handleError({
			kind: 'framework',
			error: { status: 500, message: 'Internal Error' },
			event
		});
		expect(out).toEqual({
			message: 'Something went wrong on our end. Please try again.',
			reference: expect.stringMatching(UUID)
		});
		expect(console.error).toHaveBeenCalledOnce();
	});

	it('hides unknown error detail behind 5xx copy', () => {
		const out = handleError({ kind: 'unknown', error: new Error('db down'), event });
		expect(out).toMatchObject({ message: 'Something went wrong on our end. Please try again.' });
		expect(console.error).toHaveBeenCalledOnce();
	});

	it('reports an unexpected error once, under the reference the error page shows', async () => {
		const out = handleError({ kind: 'unknown', error: new Error('render blew up'), event });
		const reference = (out as { reference?: string }).reference;
		expect(reference).toMatch(UUID);
		// the transport is imported on the first report (never statically: hooks.client.ts says why)
		// (an earlier test's report may still arrive: count this one's)
		const mine = () =>
			reportClientError.mock.calls.filter(
				(c: unknown[]) => (c[0] as { message?: string }).message === 'render blew up'
			);
		await vi.waitFor(() => expect(mine()).toHaveLength(1));
		expect(mine()[0][0]).toMatchObject({
			kind: 'handle',
			message: 'render blew up',
			route: '/(app)/leads/[[id]]',
			reference
		});
	});
});

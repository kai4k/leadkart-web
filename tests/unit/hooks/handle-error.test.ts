import { eventFrom } from '../../support/server-event-fakes.ts';
import type { HandleClientError } from '@sveltejs/kit/hooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrowserErrorInput } from '#lib/utils/error-reporter.ts';
import type * as HooksModule from '../../../src/hooks.client';
import { settledAfter } from '../helpers/wait.ts';

vi.mock('#lib/i18n/index.ts', () => ({ initI18n: () => {}, readDocumentLocale: () => 'en' }));
vi.mock('svelte-i18n', () => ({ waitLocale: () => Promise.resolve() }));
/** What reached the reporter (the whole reporter is loaded on the first report: hooks.client.ts says why). */
const reported = vi.hoisted(() => [] as BrowserErrorInput[]);
const loads = vi.hoisted(() => ({ count: 0 }));
vi.mock('#lib/api/client-errors.ts', () => ({
	createBrowserErrorReporter: () => {
		loads.count += 1;
		return (input: BrowserErrorInput) => reported.push(input);
	}
}));

type HandleErrorInput = Parameters<HandleClientError>[0];

const event = eventFrom<HandleErrorInput['event']>({
	url: new URL('http://x/leads/1?q=secret'),
	// @ts-expect-error a made-up route id: only the reporter sees it
	route: { id: '/(app)/leads/[[id]]' }
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Every test its own hooks module, so its own reporter: one test's reports never spend another's cap or dedupe window.
let hooks: typeof HooksModule;
beforeEach(async () => {
	vi.resetModules();
	reported.length = 0;
	loads.count = 0;
	hooks = await import('../../../src/hooks.client');
	// Framework and unknown branches log; keep test output pristine.
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe('handleError (Kit 3 kind-based)', () => {
	it('keeps app errors (error(404, "Person not found")) on Kit defaults', () => {
		const out = hooks.handleError({
			kind: 'app',
			error: { status: 404, message: 'Person not found' },
			event
		});
		expect(out).toBeUndefined();
		expect(console.error).not.toHaveBeenCalled();
	});

	it('maps a framework 404 (route miss) to generic copy, never reported (the reporter is not even loaded)', async () => {
		const out = hooks.handleError({
			kind: 'framework',
			error: { status: 404, message: 'Not Found' },
			event
		});
		expect(out).toEqual({ message: 'Page not found' });
		expect(console.error).toHaveBeenCalledOnce();
		await Promise.resolve();
		expect(loads.count).toBe(0);
		expect(reported).toEqual([]);
	});

	it('keeps a framework non-404 4xx message', () => {
		const out = hooks.handleError({
			kind: 'framework',
			error: { status: 405, message: 'Method Not Allowed' },
			event
		});
		expect(out).toEqual({ message: 'Method Not Allowed' });
		expect(console.error).toHaveBeenCalledOnce();
	});

	it('maps a framework 500 to generic 5xx copy', () => {
		const out = hooks.handleError({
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
		const out = hooks.handleError({ kind: 'unknown', error: new Error('db down'), event });
		expect(out).toMatchObject({ message: 'Something went wrong on our end. Please try again.' });
		expect(console.error).toHaveBeenCalledOnce();
	});

	it('reports an unexpected error once, under the reference the error page shows', async () => {
		const error = new Error('render blew up');
		const out = hooks.handleError({ kind: 'unknown', error, event });
		const reference = (out as { reference?: string }).reference;
		expect(reference).toMatch(UUID);
		await vi.waitFor(() => expect(reported).toHaveLength(1));
		expect(reported[0]).toEqual({
			error,
			kind: 'handle',
			routeId: '/(app)/leads/[[id]]',
			pathname: '/leads/1',
			reference
		});
		expect(loads.count).toBe(1);
	});
});

describe('the window listeners (init)', () => {
	const fire = (init: ErrorEventInit) => window.dispatchEvent(new ErrorEvent('error', init));
	// each test's init adds its own listeners: they go with the test, so one module's reporter never hears another's
	const added: Array<[string, EventListenerOrEventListenerObject]> = [];
	beforeEach(() => {
		const add = window.addEventListener.bind(window);
		vi.spyOn(window, 'addEventListener').mockImplementation(((
			type: string,
			listener: EventListenerOrEventListenerObject,
			options?: boolean | AddEventListenerOptions
		) => {
			added.push([type, listener]);
			add(type, listener, options);
		}) as typeof window.addEventListener);
	});
	afterEach(() => {
		for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
	});

	it('report an uncaught error with its pathname', async () => {
		await hooks.init();
		const error = new Error('click handler broke');
		fire({ message: error.message, error });
		await vi.waitFor(() => expect(reported).toHaveLength(1));
		expect(reported[0]).toMatchObject({ error, kind: 'error', pathname: window.location.pathname });
	});

	it('ignore ResizeObserver-loop and cross-origin "Script error." noise (review M9)', async () => {
		await hooks.init();
		await settledAfter(() => {
			fire({ message: 'ResizeObserver loop completed with undelivered notifications.' });
			fire({ message: 'ResizeObserver loop limit exceeded' });
			fire({ message: 'Script error.' });
			fire({ message: 'Script error.', error: null });
		});
		// noise loads nothing; the next real error is the first report
		expect(loads.count).toBe(0);
		const error = new Error('real');
		fire({ message: error.message, error });
		await vi.waitFor(() => expect(reported).toHaveLength(1));
		expect(reported[0]!.error).toBe(error);
	});
});

/**
 * The pure parts of the live suite's helpers (no Playwright): what a response counts as, which 4xx a test may allow,
 * which console lines are noise, and the names of the records a run creates. Written because the allow-list matched by
 * substring, so one entry admitted every 4xx under a prefix.
 */
import { isIP } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	classifyResponse,
	clientAddress,
	cleanup,
	consoleErrorsThatCount,
	liveEmail,
	liveName,
	livePhone,
	runId,
	sharedPrefix,
	unexpected,
	type Diagnostics
} from '../../live/diagnostics.ts';
import { answered, retryOptions } from '../../live/api.ts';

const diag = (over: Partial<Diagnostics> = {}): Diagnostics => ({
	consoleErrors: [],
	pageErrors: [],
	api4xx: [],
	api5xx: [],
	...over
});

describe('classifyResponse', () => {
	it('an /api/ answer under 400 is nothing', () => {
		expect(classifyResponse('GET', '/api/v1/users', 200)).toBeNull();
		expect(classifyResponse('GET', '/api/v1/users', 399)).toBeNull();
	});

	it('a 4xx and a 5xx are told apart, as one `METHOD path -> status` line', () => {
		expect(classifyResponse('GET', '/api/v1/orders', 404)).toEqual({
			kind: '4xx',
			line: 'GET /api/v1/orders -> 404'
		});
		expect(classifyResponse('POST', '/api/v1/roles', 500)).toEqual({
			kind: '5xx',
			line: 'POST /api/v1/roles -> 500'
		});
	});

	it('anything that is not an /api/ path is not the suite’s business', () => {
		expect(classifyResponse('GET', '/orders', 404)).toBeNull();
	});
});

describe('consoleErrorsThatCount', () => {
	it('drops Chrome’s "Failed to load resource" (the same fact as the 4xx/5xx lines) and keeps the rest', () => {
		expect(
			consoleErrorsThatCount([
				'Failed to load resource: the server responded with a status of 404 ()',
				'Uncaught TypeError: x is undefined'
			])
		).toEqual(['Uncaught TypeError: x is undefined']);
	});
});

describe('unexpected: the allow-list is exact', () => {
	it('nothing seen, nothing unexpected', () => {
		expect(unexpected(diag(), [])).toEqual({
			pageErrors: [],
			consoleErrors: [],
			api5xx: [],
			unexpected4xx: []
		});
	});

	it('a 4xx nobody allowed is unexpected', () => {
		expect(unexpected(diag({ api4xx: ['GET /api/v1/orders -> 403'] }), []).unexpected4xx).toEqual([
			'GET /api/v1/orders -> 403'
		]);
	});

	it('an exact `METHOD path -> status` line allows that line', () => {
		const d = diag({ api4xx: ['GET /api/v1/orders -> 404'] });
		expect(unexpected(d, ['GET /api/v1/orders -> 404']).unexpected4xx).toEqual([]);
	});

	it('a prefix of a path does not allow a longer path (no substring match)', () => {
		const d = diag({ api4xx: ['GET /api/v1/orders/orders -> 403'] });
		expect(unexpected(d, ['GET /api/v1/orders']).unexpected4xx).toEqual([
			'GET /api/v1/orders/orders -> 403'
		]);
		expect(unexpected(d, ['GET /api/v1/orders -> 403']).unexpected4xx).toEqual([
			'GET /api/v1/orders/orders -> 403'
		]);
	});

	it('the same path with another status is not allowed', () => {
		const d = diag({ api4xx: ['GET /api/v1/orders -> 403'] });
		expect(unexpected(d, ['GET /api/v1/orders -> 404']).unexpected4xx).toHaveLength(1);
	});

	it('a method + path pattern + status entry allows exactly what it names (one id in the middle)', () => {
		const allow = [
			{ method: 'POST', path: /^\/api\/v1\/roles\/[^/]+\/deactivate$/, status: 409 }
		] as const;
		const ok = diag({ api4xx: ['POST /api/v1/roles/abc/deactivate -> 409'] });
		expect(unexpected(ok, allow).unexpected4xx).toEqual([]);
		// another status, another method, another path under the same prefix: all unexpected
		for (const line of [
			'POST /api/v1/roles/abc/deactivate -> 403',
			'GET /api/v1/roles/abc/deactivate -> 409',
			'POST /api/v1/roles/abc/permissions -> 409',
			'POST /api/v1/roles/abc/deactivate/extra -> 409'
		])
			expect(unexpected(diag({ api4xx: [line] }), allow).unexpected4xx, line).toEqual([line]);
	});

	it('page errors, console errors that count and any 5xx are always unexpected', () => {
		const out = unexpected(
			diag({
				pageErrors: ['boom'],
				consoleErrors: ['Failed to load resource: 404', 'real error'],
				api5xx: ['GET /api/v1/x -> 500']
			}),
			['GET /api/v1/x -> 500']
		);
		expect(out).toEqual({
			pageErrors: ['boom'],
			consoleErrors: ['real error'],
			api5xx: ['GET /api/v1/x -> 500'],
			unexpected4xx: []
		});
	});
});

describe('cleanup', () => {
	it('a step that works is silent', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await cleanup('role live-x-role', () => Promise.resolve());
		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();
	});

	it('a step that fails is not fatal, and says what was left active', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await expect(
			cleanup('member live-x@leadkart.local', () => Promise.reject(new Error('page closed')))
		).resolves.toBeUndefined();
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toContain('member live-x@leadkart.local');
		expect(String(warn.mock.calls[0]![0])).toContain('page closed');
		warn.mockRestore();
	});

	it('a write Go refuses is reported with its status and code, not swallowed', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const refusing = () => Promise.resolve({ status: 409, body: { error: 'not_cancellable' } });
		await cleanup('receipt live-x', () =>
			answered(refusing, 'POST', '/api/v1/receipts/x/cancel', {}, retryOptions())
		);
		expect(String(warn.mock.calls[0]![0])).toContain('answered 409 not_cancellable');
		warn.mockRestore();
	});
});

describe('client addresses', () => {
	// Go rate-limits every API call per client address (10 a second, burst 60). One address for the whole suite
	// is one bucket the suite itself empties (and so does anyone else on the same Go): each test is its own client.
	it('every call gives a new, valid, private IPv4 address', () => {
		const seen = new Set<string>();
		for (let i = 0; i < 2000; i++) {
			const address = clientAddress();
			expect(isIP(address)).toBe(4);
			expect(address.startsWith('10.')).toBe(true);
			seen.add(address);
		}
		expect(seen.size).toBe(2000);
	});
});

describe('run names', () => {
	const before = process.env.LK_LIVE_RUN_ID;
	afterEach(() => {
		if (before === undefined) delete process.env.LK_LIVE_RUN_ID;
		else process.env.LK_LIVE_RUN_ID = before;
	});

	it('the run id is live-<14 digits> and the same for the whole run', () => {
		delete process.env.LK_LIVE_RUN_ID;
		expect(runId()).toMatch(/^live-\d{14}$/);
		expect(runId()).toBe(runId());
	});

	it('a record name and an email carry the run id and what they are for', () => {
		process.env.LK_LIVE_RUN_ID = 'live-20261126101500';
		expect(liveName('role')).toBe('live-20261126101500-role');
		expect(liveEmail('holder')).toBe('live-20261126101500-holder@leadkart.local');
	});

	// review T14 minor 12: a lead's phone comes from the run, so a rerun is reproducible and another run's lead differs
	it('a phone is an Indian mobile, the same for one run and purpose, another for another run or purpose', () => {
		process.env.LK_LIVE_RUN_ID = 'live-20261126101500';
		const phone = livePhone('lead');
		expect(phone).toMatch(/^\+919\d{9}$/);
		expect(livePhone('lead')).toBe(phone);
		expect(livePhone('other')).not.toBe(phone);
		process.env.LK_LIVE_RUN_ID = 'live-20261126101501';
		expect(livePhone('lead')).not.toBe(phone);
	});
});

// review T14 minor 11: the one search that narrows a list to a run's members never folds an empty list
describe('sharedPrefix', () => {
	it('is the longest start every string shares', () => {
		expect(sharedPrefix(['live-1-a@x', 'live-1-b@x'])).toBe('live-1-');
		expect(sharedPrefix(['only'])).toBe('only');
	});

	it('refuses an empty list instead of throwing a TypeError from reduce', () => {
		expect(() => sharedPrefix([])).toThrow(/at least one/);
	});
});

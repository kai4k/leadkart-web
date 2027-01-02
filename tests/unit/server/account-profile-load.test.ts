/**
 * /settings/account/profile's load reads the caller's own membership from Go. A refusal is never a silent bounce to
 * Home: Go's rate limit is the app's 429 with Go's wait (`throwGoRateLimited`), and any other failure is the error
 * page with Go's status (`goErrorStatus`), its unread body dropped.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const goFetch = vi.hoisted(() => vi.fn());
const setHeaders = vi.hoisted(() => vi.fn());
vi.mock('#lib/server/go-fetch.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goFetch
}));
vi.mock('#lib/server/principal.ts', () => ({
	ownPrincipal: () => ({ membershipId: 'm1', personId: 'p1', tenantId: 't1' })
}));
vi.mock('$app/server', () => ({ getRequestEvent: () => ({ setHeaders }) }));

import { load } from '../../../src/routes/(app)/settings/account/profile/+page.server.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const run = async () =>
	load(
		eventFrom({ cookies: cookiesFrom({ get: () => 'tok' }), parent: () => Promise.resolve({}) })
	);

const answer = (status: number, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify({ error: 'x' }), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});

beforeEach(() => {
	goFetch.mockReset();
	setHeaders.mockReset();
});

describe('account profile load', () => {
	it("reads the caller's own membership, never under the operator scope", async () => {
		goFetch.mockResolvedValue(
			new Response(JSON.stringify({ membership_id: 'm1' }), { status: 200 })
		);
		expect(await run()).toEqual({ profile: { membership_id: 'm1' } });
		expect(goFetch).toHaveBeenCalledWith(expect.anything(), '/v1/users/m1', { scoped: false });
	});

	it("a rate limit is the app's 429 with Go's wait, not a bounce to Home", async () => {
		goFetch.mockResolvedValue(answer(429, { 'retry-after': '5' }));
		await expect(run()).rejects.toMatchObject({
			status: 429,
			body: { message: 'Too many requests', retryAfterSeconds: 5 }
		});
		expect(setHeaders).toHaveBeenCalledWith({ 'retry-after': '5' });
	});

	it.each([403, 404, 500, 503])(
		"any other failure is the error page with Go's status (%i)",
		async (status) => {
			goFetch.mockResolvedValue(answer(status));
			await expect(run()).rejects.toMatchObject({ status });
		}
	);

	it('a Go redirect (3xx) is a bad gateway, never followed', async () => {
		goFetch.mockResolvedValue(new Response(null, { status: 302 }));
		await expect(run()).rejects.toMatchObject({ status: 502 });
	});

	it('drops the unread body of a refusal', async () => {
		const cancel = vi.fn(() => Promise.resolve());
		goFetch.mockResolvedValue({ ok: false, status: 500, headers: new Headers(), body: { cancel } });
		await run().catch(() => {});
		expect(cancel).toHaveBeenCalledTimes(1);
	});
});

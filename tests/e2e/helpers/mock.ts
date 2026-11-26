/**
 * Mock-server control plane client.
 *
 * Tests push fixtures into the Go-side mock (port 9999) via these helpers
 * before navigating. The BFF then hits the mock for every server-to-server
 * call, so what reaches the browser is identical to a real backend response.
 *
 * Every fixture is validated against Go's generated contract at registration
 * (see ./contract.ts): a fixture Go could not send throws here.
 *
 * Always call `resetMock()` in beforeEach to clear state from prior tests.
 */

import { assertFixtures } from './contract.ts';

const MOCK_BASE = process.env.MOCK_BASE ?? 'http://localhost:9999';

export interface MockFixture {
	method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	/** Exact path, or path ending in `*` for prefix match. */
	path: string;
	/**
	 * Answer only a call whose query string has every one of these parameters with exactly this value
	 * (`{ manager: 'inactive' }`). A fixture with a `query` beats one without, whatever the order.
	 */
	query?: Record<string, string>;
	status: number;
	body?: unknown;
	headers?: Record<string, string>;
	/** Serve this fixture for its first N hits only, then fall back to the previous one. */
	times?: number;
}

export async function resetMock(): Promise<void> {
	await fetch(`${MOCK_BASE}/_mock/reset`, { method: 'POST' });
}

export async function registerMock(fixture: MockFixture): Promise<void> {
	assertFixtures([fixture]);
	await fetch(`${MOCK_BASE}/_mock/register`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(fixture)
	});
}

/**
 * Registers a fixture the Go contract would REFUSE, without the guard. Only for a test that proves
 * the app's reaction to a server that broke its contract (the name is the warning); never to make
 * a screen look right.
 */
export async function registerOutOfContract(fixture: MockFixture): Promise<void> {
	await fetch(`${MOCK_BASE}/_mock/register`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(fixture)
	});
}

export async function registerMocks(fixtures: MockFixture[]): Promise<void> {
	assertFixtures(fixtures);
	await fetch(`${MOCK_BASE}/_mock/registerMany`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(fixtures)
	});
}

export async function listMockCalls(): Promise<
	Array<{
		method: string;
		path: string;
		/** The raw query string, `?a=b` (empty when there is none). */
		query: string;
		body: string;
		authorization: string | null;
		'x-tenant-id': string | null;
		/** The operator's reason for being in the company (ADR 0076 P3), sent by the BFF beside X-Tenant-Id. */
		'x-tenant-scope-reason': string | null;
		/** What the BFF sent as the caller's address: exactly one IP on every call. */
		'x-forwarded-for': string | null;
		at: number;
	}>
> {
	const resp = await fetch(`${MOCK_BASE}/_mock/calls`);
	return resp.json();
}

/** Calls the mock could not answer (no fixture registered): the BFF asked Go for something the test never described. */
export async function listUnregisteredCalls(): Promise<Array<{ method: string; path: string }>> {
	const resp = await fetch(`${MOCK_BASE}/_mock/unregistered`);
	return resp.json();
}

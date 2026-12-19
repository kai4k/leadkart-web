/**
 * Mock-server control plane client.
 *
 * Tests push fixtures into the Go-side mock via these helpers before navigating. The mock is the
 * CURRENT WORKER's own (helpers/servers.ts starts one per worker; worker-ports.ts says where), and
 * that worker's BFF hits it for every server-to-server call, so what reaches the browser is identical
 * to a real backend response and no other worker's test can see or wipe these fixtures.
 *
 * Every fixture is validated against Go's generated contract at registration
 * (see ./contract.ts): a fixture Go could not send throws here.
 *
 * The e2e `test` (helpers/test.ts) resets the mock before and after every test.
 */

import { assertFixtures } from './contract.ts';
import { mockOrigin } from './worker-ports.ts';

const MOCK_BASE = mockOrigin();

export interface MockFixture {
	method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	/** Exact path, or path ending in `*` for prefix match. */
	path: string;
	/**
	 * Answer only a call whose query string has every one of these parameters with exactly this value
	 * (`{ manager: 'left' }`). A fixture with a `query` beats one without, whatever the order.
	 */
	query?: Record<string, string>;
	/**
	 * Answer only a call made with this kind of Bearer: `impersonation` (an impersonation session's scoped token, which
	 * carries an `act` claim) or `own` (any other). A fixture with a `token` beats one without, whatever the order.
	 */
	token?: 'impersonation' | 'own';
	status: number;
	body?: unknown;
	headers?: Record<string, string>;
	/** The answer's bytes (a PDF), instead of a JSON `body`; name its content-type in `headers`. */
	bodyBase64?: string;
	/**
	 * A file instead of `body` (CSV, XLSX): `text` sent as is, or `chunks` streamed, each after its delay, with the
	 * headers out at once. Only on a 2xx whose `content-type` (named in `headers`) the Go route declares.
	 */
	text?: string;
	chunks?: string[];
	firstChunkDelayMs?: number;
	chunkDelayMs?: number;
	/** Destroy the socket after this many chunks: a stream cut after its headers. */
	abortAfterChunks?: number;
	/** Serve this fixture for its first N hits only, then fall back to the previous one. */
	times?: number;
	/**
	 * Top-level members of the answer taken from the request's JSON body (Go answering with what the caller named: a bulk
	 * chunk's `import_id`). `body` still holds a contract-valid value for each, for the contract guard.
	 */
	echo?: string[];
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
		/** Only a bulk chunk or a held-row retry carries one: the BFF forwards an allowlist of headers. */
		'x-command-id': string | null;
		/** Go's known-browser header: the cookie of the email being signed in, sent by the BFF (never the browser). */
		'x-device-token': string | null;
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

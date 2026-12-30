import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gatewayCalls, type Call } from '../helpers/gateway-calls.ts';
import { findEndpoint, normalizePath, segmentsMatch } from '../../e2e/helpers/contract.ts';

/**
 * Every Go call the web makes (`bff-client.ts`'s `api` in the browser, goFetch /
 * goAuthFetch on the server) must hit a
 * route in leadkart-go api/openapi.yaml. Paths that do not are the remaining
 * contract debt: each is pinned here with the task that re-contracts it, so a
 * NEW unknown path fails the build and a fixed one cannot linger on the list.
 * ONE mechanism: a pin is a pattern that matches exactly the paths it names (per path, or one
 * per whole area where the area is not yet itemised: crm). A pin that ends in
 * `(\/|$)` would swallow every path under it, so none is allowed for an area itemised below.
 */
// Empty since the pin to int/g5-staging: Go serves every route the web asks for. A path Go does not serve yet is
// pinned here again, per path, with the task that re-contracts it.
const KNOWN_DEBT: ReadonlyArray<{ pattern: RegExp; task: string }> = [];

// Read through the compiler (`gateway-calls.ts`), so a path a helper builds is the path the helper returns.
const { calls, unresolved } = gatewayCalls();

// Go's paths start at `/v1`; every other path the browser asks for is a route the BFF serves itself.
const goCalls = calls.filter((c) => c.path.startsWith('/v1/'));
const bffCalls = calls.filter((c) => !c.path.startsWith('/v1/'));
const unknown = goCalls.filter((c) => !findEndpoint(c.method, `/api${c.path}`));
const debt = (c: Call) => KNOWN_DEBT.find((d) => d.pattern.test(normalizePath(`/api${c.path}`)));

describe('the route matcher: a literal segment is not an id when the verb is unknown', () => {
	it('ANY never lets a literal segment fill a {param}', () => {
		expect(findEndpoint('ANY', '/api/v1/inventory/products/not-a-route')).toBeUndefined();
		expect(findEndpoint('ANY', '/api/v1/inventory/products/{}')).toBeDefined();
	});

	it('a known verb still takes a concrete id for a {param}', () => {
		expect(findEndpoint('GET', '/api/v1/inventory/products/7c1e0f4a')).toBeDefined();
		expect(findEndpoint('GET', '/api/v1/inventory/products/export')).toBeDefined();
	});

	it('segmentsMatch: strictLiterals refuses a literal against a param, and not a param against a param', () => {
		expect(segmentsMatch(['a', 'export'], ['a', '{}'])).toBe(true);
		expect(segmentsMatch(['a', 'export'], ['a', '{}'], false, true)).toBe(false);
		expect(segmentsMatch(['a', '{}'], ['a', '{}'], false, true)).toBe(true);
		expect(segmentsMatch(['a', 'export'], ['a', 'export'], false, true)).toBe(true);
	});
});

describe('every web call targets a route in leadkart-go api/openapi.yaml', () => {
	it('finds the gateway and server-side calls', () => {
		expect(calls.length).toBeGreaterThan(40);
		expect(new Set(calls.map((c) => c.file)).size).toBeGreaterThan(10);
	});

	it('reads the path of every call (one it cannot read is not checked, so it fails)', () => {
		expect(unresolved).toEqual([]);
	});

	it('reads a path a helper builds', () => {
		expect(calls.map((c) => `${c.method} ${c.path}`)).toContain(
			'POST /v1/users/{}/documents/{}/archivals'
		);
	});

	it('covers the gateway files, the server helpers and the server routes', () => {
		const files = new Set(calls.map((c) => c.file));
		expect(files.has('src/lib/features/users/api.ts')).toBe(true);
		expect(files.has('src/lib/server/capabilities.ts')).toBe(true);
		expect(files.has('src/lib/features/tenant/tenant-server-gateway.ts')).toBe(true);
	});

	it.each(bffCalls.map((c) => [`${c.method} ${c.path} (${c.file}:${c.line})`, c] as const))(
		'BFF route %s',
		(_name, c) => {
			const route = readFileSync(`src/routes/api${c.path}/+server.ts`, 'utf8');
			expect(route).toMatch(new RegExp(`export (const|async function|function) ${c.method}\\b`));
		}
	);

	it('the raw-echo BFF auth routes are gone (sign-in is a form action; email-link flows are removed)', () => {
		for (const route of [
			'login',
			'request-password-reset',
			'reset-password',
			'confirm-email-change'
		]) {
			expect(existsSync(`src/routes/auth/${route}/+server.ts`), route).toBe(false);
		}
		expect(existsSync('src/routes/auth/logout/+server.ts')).toBe(true);
	});

	it('every unknown path is pinned to the task that re-contracts it', () => {
		const unpinned = unknown.filter((c) => !debt(c));
		expect(unpinned.map((c) => `${c.method} ${c.path} (${c.file}:${c.line})`)).toEqual([]);
	});

	it('no area catch-all pin sits beside per-path pins of the same area (it would pin nothing)', () => {
		const sources = KNOWN_DEBT.map((d) => d.pattern.source);
		const open = String.raw`(\/|$)`;
		const catchAlls = sources.filter((x) => x.endsWith(String.raw`\/`) || x.endsWith(open));
		for (const area of catchAlls) {
			const prefix = area.replace(open, '');
			const swallowed = sources.filter((x) => x !== area && x.startsWith(prefix));
			expect(swallowed, `${area} swallows the per-path pins`).toEqual([]);
		}
	});

	it('no pinned debt entry is stale (every entry still matches an unknown path)', () => {
		const stale = KNOWN_DEBT.filter((d) => !unknown.some((c) => debt(c) === d));
		expect(stale.map((d) => `${d.pattern} -> ${d.task}`)).toEqual([]);
	});

	it.each(
		goCalls
			.filter((c) => !unknown.includes(c))
			.map((c) => [`${c.method} ${c.path} (${c.file}:${c.line})`, c] as const)
	)('%s', (_name, c) => {
		expect(findEndpoint(c.method, `/api${c.path}`)).toBeDefined();
	});
});

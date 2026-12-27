import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	IMPERSONATION_REFUSED,
	type Operation
} from '../../../src/lib/api/generated/impersonation-refused.ts';
import { offers } from '../../../src/lib/api/offers.ts';
import { findEndpoint, normalizePath } from '../../e2e/helpers/contract.ts';
import { gatewayCalls } from '../helpers/gateway-calls.ts';

/**
 * Every call the web makes that Go refuses an impersonation session is asked about somewhere in `src/` by its
 * operation (`offers(caps, op)`, or an `op` a shared control asks for). No exception list.
 * Limit: it cannot see a SECOND, unguarded button for an operation another button already asks about.
 */
const session = { impersonation: {} };
const operationOf = new Map(
	[...IMPERSONATION_REFUSED].map((op) => {
		const [method, path] = op.split(' ');
		return [`${method} ${normalizePath(`/api${path}`)}`, op] as const;
	})
);

const source = globSync('src/**/*.{ts,svelte}')
	.map((f) => f.replaceAll('\\', '/'))
	.filter((f) => !f.startsWith('src/lib/api/generated/') && !f.startsWith('src/routes/(dev)/'))
	.map((f) => readFileSync(f, 'utf8'))
	.join('\n');

// A report's export names its operation from the catalogue entry's typed path, not by a literal.
const reportExport = /^POST \/v1\/[a-z]+\/reports\/[a-z0-9-]+\/export$/;
const reportsAsk = source.includes('`POST ${entry.path}/export`');

const asked = (op: Operation) =>
	source.includes(`'${op}'`) || (reportsAsk && reportExport.test(op));

describe('offers()', () => {
	it('refuses a flagged operation a session would send with its own token, and nothing else', () => {
		expect(offers(session, 'POST /v1/saved-views')).toBe(false);
		expect(offers(session, 'GET /v1/search/records')).toBe(true);
		// flagged, but the BFF sends the operator's own token
		expect(offers(session, 'GET /v1/platform/stats')).toBe(true);
		expect(offers({}, 'POST /v1/saved-views')).toBe(true);
		expect(offers(undefined, 'POST /v1/saved-views')).toBe(true);
	});
});

describe('no refused operation is offered during impersonation', () => {
	const called = gatewayCalls().calls.flatMap((c) => {
		const endpoint = findEndpoint(c.method, `/api${c.path}`);
		const op =
			endpoint &&
			operationOf.get(`${endpoint.method.toUpperCase()} ${normalizePath(endpoint.path)}`);
		return op ? [{ op, at: `${c.file}:${c.line}` }] : [];
	});

	it('the scan sees the calls', () => {
		expect(called.map((c) => c.op)).toContain('POST /v1/saved-views');
	});

	it('every one is asked about', () => {
		const unasked = called
			.filter((c) => !offers(session, c.op) && !asked(c.op))
			.map((c) => `${c.op} (${c.at})`);
		expect([...new Set(unasked)].sort()).toEqual([]);
	});
});

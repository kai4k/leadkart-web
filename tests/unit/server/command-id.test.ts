/**
 * The one browser header the proxy ever forwards: `X-Command-Id`, the per-chunk idempotency key of a bulk import. Go
 * replays a stored 2xx for a repeated id, so it is forwarded ONLY on a POST to a path ending `/bulk`, `/bulk/retry` or one of the leads' bulk changes (`/crm/leads/stage-changes`, `/temperature-changes`, `/reminder-additions`) and only when it
 * is a UUID; every other route keeps dropping it (a replayed answer elsewhere could show a temporary password twice).
 */
import { describe, expect, it } from 'vitest';
import { forwardedCommandId } from '#lib/server/command-id.ts';

const UUID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('forwardedCommandId', () => {
	it.each([
		['POST', 'v1/users/bulk', UUID, UUID],
		['POST', 'v1/users/bulk', UUID.toUpperCase(), UUID.toUpperCase()],
		['POST', 'v1/users/bulk', 'attacker', null],
		['POST', 'v1/users/bulk', `${UUID},${UUID}`, null],
		['POST', 'v1/users/bulk', '', null],
		['POST', 'v1/users', UUID, null],
		['POST', 'v1/inventory/products/bulk/retry', UUID, UUID],
		['POST', 'v1/inventory/products/bulk/retry', 'attacker', null],
		['POST', 'v1/users/bulk/x', UUID, null],
		['POST', 'v1/users/xbulk/retry', UUID, null],
		['PUT', 'v1/users/bulk/retry', UUID, null],
		['POST', 'v1/users/bulky', UUID, null],
		['PUT', 'v1/users/bulk', UUID, null],
		['GET', 'v1/users/bulk', UUID, null],
		['POST', 'v1/users/u1/reactivate', UUID, null],
		// the three bulk changes on leads: reminder-additions needs the id (400 command_id_required), the others replay on it
		['POST', 'v1/crm/leads/stage-changes', UUID, UUID],
		['POST', 'v1/crm/leads/temperature-changes', UUID, UUID],
		['POST', 'v1/crm/leads/reminder-additions', UUID, UUID],
		['POST', 'v1/crm/leads/reminder-additions', 'attacker', null],
		['GET', 'v1/crm/leads/reminder-additions', UUID, null],
		['POST', 'v1/crm/leads/reminder-additions/x', UUID, null],
		['POST', 'v1/crm/leads/bulk-assign', UUID, null],
		// a marketplace purchase: a retry after a lost answer replays Go's stored 201, so a lead is never bought twice
		['POST', 'v1/marketplace/purchases', UUID, UUID],
		['POST', 'v1/marketplace/purchases', 'attacker', null],
		['GET', 'v1/marketplace/purchases', UUID, null],
		['POST', 'v1/marketplace/purchases/p1/retry', UUID, null]
	])('%s %s with %j: %j', (method, path, value, expected) => {
		expect(forwardedCommandId(method, path, new Headers({ 'x-command-id': value }))).toBe(expected);
	});

	it('no header is no id', () => {
		expect(forwardedCommandId('POST', 'v1/users/bulk', new Headers())).toBeNull();
	});
});

/**
 * The one browser header the proxy ever forwards: `X-Command-Id`, the idempotency key of a bulk import chunk or of a
 * money write. Go replays a stored 2xx for a repeated id, so it is forwarded ONLY on a POST to a path ending `/bulk` or
 * `/bulk/retry`, one of the leads' bulk changes (`/crm/leads/stage-changes`, `/temperature-changes`,
 * `/reminder-additions`), the medicines' bulk `/deactivations` and `/reactivations`, a purchase order's create, or one of the money writes (receipts, supplier payments, credit applications), and only when it
 * is a UUID; every other route keeps dropping it (a replayed answer elsewhere could show a temporary password twice).
 */
import { describe, expect, it } from 'vitest';
import { forwardedCommandId } from '#lib/server/command-id.ts';

const UUID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('forwardedCommandId', () => {
	it.each([
		['POST', 'v1/marketplace/checkouts', UUID, UUID],
		['POST', 'v1/marketplace/checkouts/x', UUID, null],
		['PUT', 'v1/crm/distribution-rules', UUID, UUID],
		['PUT', 'v1/crm/distribution-rules', 'attacker', null],
		['POST', 'v1/crm/distribution-rules', UUID, null],
		['PUT', 'v1/marketplace/checkouts', UUID, null],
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
		['POST', `v1/platform/unverified-contacts/${UUID}/calls`, UUID, UUID],
		['POST', 'v1/platform/unverified-contacts/c1/calls', UUID, null],
		['POST', `v1/platform/unverified-contacts/${UUID}/verify`, UUID, null],
		['POST', 'v1/orders/receipts', UUID, UUID],
		['POST', 'v1/purchase/payments', UUID, UUID],
		['POST', 'v1/orders/credit-applications', UUID, UUID],
		['POST', 'v1/purchase/credit-applications', UUID, UUID],
		['POST', 'v1/purchase/orders', UUID, UUID],
		['POST', 'v1/orders/orders', UUID, null],
		['PUT', 'v1/purchase/orders', UUID, null],
		['POST', 'v1/orders/receipts', 'attacker', null],
		['PUT', 'v1/orders/receipts', UUID, null],
		['POST', 'v1/orders/receipts/r1/refunds', UUID, null],
		['POST', `v1/orders/receipts/${UUID}/refunds`, UUID, UUID],
		['POST', `v1/orders/receipts/${UUID}/refunds/x`, UUID, null],
		['POST', `v1/orders/orders/${UUID}/payments`, UUID, UUID],
		['POST', `v1/orders/orders/${UUID}/payments`, 'attacker', null],
		['POST', 'v1/orders/orders/o1/payments', UUID, null],
		['POST', `v1/orders/advance-refunds/${UUID}/reversals`, UUID, UUID],
		['POST', `v1/orders/advance-refunds/${UUID}/reversals/x`, UUID, null],
		['POST', `v1/orders/imports/${UUID}/credit-applications`, UUID, UUID],
		['POST', `v1/purchase/imports/${UUID}/credit-applications`, UUID, UUID],
		['POST', `v1/purchase/imports/${UUID}/credit-applications`, 'attacker', null],
		['POST', 'v1/orders/imports/i1/credit-applications', UUID, null],
		['POST', `v1/orders/imports/${UUID}/credit-applications/x`, UUID, null],
		['POST', `v1/orders/imports/${UUID}/credit-application-proposals`, UUID, null],
		['GET', `v1/orders/imports/${UUID}/credit-applications`, UUID, null],
		['POST', `x/v1/orders/imports/${UUID}/credit-applications`, UUID, null],
		['POST', 'v1/orders/orders/o1/payments', UUID, null],
		['POST', 'x/v1/purchase/payments', UUID, null],
		['POST', `v1/orders/orders/${UUID}/cancel`, UUID, UUID],
		['POST', 'v1/orders/orders/x1/cancel', UUID, null],
		['POST', `v1/orders/orders/${UUID}/cancel/x`, UUID, null],
		['POST', `v1/orders/orders/${UUID}/cancellations/retry`, UUID, UUID],
		['POST', 'v1/orders/orders/x1/cancellations/retry', UUID, null],
		['POST', `v1/orders/orders/${UUID}/cancellations/retry/x`, UUID, null],
		['POST', `v1/orders/orders/${UUID}/stock-releases/retry`, UUID, UUID],
		['POST', 'v1/orders/orders/x1/stock-releases/retry', UUID, null],
		['POST', `v1/orders/orders/${UUID}/stock-releases/retry/x`, UUID, null],
		['POST', `v1/orders/receipts/${UUID}/cancellations`, UUID, UUID],
		['POST', 'v1/orders/receipts/x1/cancellations', UUID, null],
		['POST', `v1/orders/receipts/${UUID}/cancellations/x`, UUID, null],
		['POST', `v1/orders/receipts/${UUID}/cancellations/retry`, UUID, UUID],
		['POST', 'v1/orders/receipts/x1/cancellations/retry', UUID, null],
		['POST', `v1/orders/receipts/${UUID}/cancellations/retry/x`, UUID, null],
		['POST', `v1/orders/receipts/${UUID}/retry`, UUID, UUID],
		['POST', 'v1/orders/receipts/x1/retry', UUID, null],
		['POST', `v1/orders/receipts/${UUID}/retry/x`, UUID, null],
		['POST', `v1/orders/receipts/${UUID}/effect-dismissals`, UUID, UUID],
		['POST', 'v1/orders/receipts/x1/effect-dismissals', UUID, null],
		['POST', `v1/orders/receipts/${UUID}/effect-dismissals/x`, UUID, null],
		['POST', `v1/purchase/payments/${UUID}/cancellations`, UUID, UUID],
		['POST', 'v1/purchase/payments/x1/cancellations', UUID, null],
		['POST', `v1/purchase/payments/${UUID}/cancellations/x`, UUID, null],
		['POST', `v1/orders/credit-applications/${UUID}/reversals`, UUID, UUID],
		['POST', 'v1/orders/credit-applications/x1/reversals', UUID, null],
		['POST', `v1/orders/credit-applications/${UUID}/reversals/x`, UUID, null],
		['POST', `v1/purchase/credit-applications/${UUID}/reversals`, UUID, UUID],
		['POST', 'v1/purchase/credit-applications/x1/reversals', UUID, null],
		['POST', `v1/purchase/credit-applications/${UUID}/reversals/x`, UUID, null],
		['GET', `v1/orders/receipts/${UUID}/retry`, UUID, null],
		['POST', `v1/orders/receipts/${UUID}/retry`, 'attacker', null],
		// a step that waits on an event: try again, and dismiss a failed one (the money writes of the order and receipt screens)
		// the three bulk changes on leads: reminder-additions needs the id (400 command_id_required), the others replay on it
		['POST', 'v1/crm/leads/stage-changes', UUID, UUID],
		['POST', 'v1/crm/leads/temperature-changes', UUID, UUID],
		['POST', 'v1/crm/leads/reminder-additions', UUID, UUID],
		['POST', 'v1/crm/leads/reminder-additions', 'attacker', null],
		['GET', 'v1/crm/leads/reminder-additions', UUID, null],
		['POST', 'v1/crm/leads/reminder-additions/x', UUID, null],
		['POST', 'v1/crm/leads/bulk-assign', UUID, null],
		['POST', 'v1/inventory/products/deactivations', UUID, UUID],
		['POST', 'v1/inventory/products/reactivations', UUID, UUID],
		['POST', `v1/inventory/products/${UUID}/reactivate`, UUID, null],
		['GET', 'v1/inventory/products/deactivations', UUID, null],
		['POST', 'v1/dispatch/consignment-notes/dispatches', UUID, UUID],
		['GET', 'v1/dispatch/consignment-notes/dispatches', UUID, null],
		// a marketplace purchase: a retry after a lost answer replays Go's stored 201, so a lead is never bought twice
		['POST', 'v1/marketplace/purchases', UUID, UUID],
		['POST', 'v1/marketplace/purchases', 'attacker', null],
		['GET', 'v1/marketplace/purchases', UUID, null],
		['POST', 'v1/marketplace/purchases/p1/retry', UUID, null],
		['POST', `v1/dispatch/consignment-notes/${UUID}/redispatch`, UUID, UUID],
		['POST', 'v1/orders/cheques', UUID, UUID],
		['POST', `v1/purchase/goods-receipts/${UUID}/cancellations`, UUID, UUID]
	])('%s %s with %j: %j', (method, path, value, expected) => {
		expect(forwardedCommandId(method, path, new Headers({ 'x-command-id': value }))).toBe(expected);
	});

	it('no header is no id', () => {
		expect(forwardedCommandId('POST', 'v1/users/bulk', new Headers())).toBeNull();
	});
});

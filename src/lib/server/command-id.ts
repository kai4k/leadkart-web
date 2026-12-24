/**
 * The one header the proxy takes from the browser: `X-Command-Id`, the idempotency key of a bulk import chunk, of a
 * money write or of a logged verification call. Go requires it on an import commit and replays its stored 2xx for a
 * repeated id, so a chunk, a payment or a call sent again after a lost answer is not written twice. Go scopes the replay to the verified caller (person, membership,
 * tenant, session, method and path), so a browser-chosen id only ever replays that caller's own answer.
 *
 * Forwarded ONLY on the PUT of the company's distribution rules and on a POST to a path ending `/bulk` or `/bulk/retry`
 * (one held row landed again, which Go keys on its own id), one of the bulk changes on leads or medicines, the bulk
 * consignment-note dispatch, a purchase order's create, a marketplace purchase or checkout (their answers hold no secret), or to one of
 * MONEY_WRITES, and only when the value is a UUID. Every other route keeps dropping it: a replayed
 * 2xx elsewhere (a reactivation, an activation) could show a temporary password twice.
 */
import { isUuid } from '#lib/utils/uuid.ts';

const COMMAND_ID_HEADER = 'x-command-id';

const BULK_TAILS = [
	'bulk',
	'bulk/retry',
	// the leads' bulk changes (Go BFF 5at): `reminder-additions` refuses a call without it (400 `command_id_required`)
	'crm/leads/stage-changes',
	'crm/leads/temperature-changes',
	'crm/leads/reminder-additions',
	// the medicines' bulk deactivate and reactivate (Go 5bn): the replayed answer is a count and the skipped ids
	'inventory/products/deactivations',
	'inventory/products/reactivations',
	// many consignment notes marked dispatched at once (Go 5bp)
	'dispatch/consignment-notes/dispatches',
	// a marketplace purchase (Go BFF 5aw): a retry after a lost answer replays the stored 201, never a second buy
	'marketplace/purchases',
	// and the whole cart (5bi): the same checkout sent again answers the first answer
	'marketplace/checkouts'
];

/**
 * A purchase order's create, so the reorder screen's retry never makes a second one (its answer is an id and a number).
 */
const PURCHASE_ORDERS = 'v1/purchase/orders';

/** The money writes that carry a command id, whole paths: a receipt, a supplier payment, a credit applied, an import credit confirm, a refund. */
const MONEY_WRITES = new Set([
	'v1/orders/receipts',
	'v1/purchase/payments',
	'v1/orders/credit-applications',
	'v1/purchase/credit-applications'
]);

/**
 * The money writes whose path holds one id (an import's confirm, a receipt's refund and cancel, an order's refund and
 * cancel, a refund's undo, an application's undo, a supplier payment's cancel) and the try-again and dismiss of a step
 * that waits on an event (an order's cancellation and stock release, a receipt's token and cancellation): the shape,
 * whole, and the id a UUID.
 */
const MONEY_WRITE_SHAPES = [
	// a verification call (not money): a retry after a lost answer must not log it twice
	/^v1\/platform\/unverified-contacts\/([^/]+)\/calls$/,
	/^v1\/orders\/imports\/([^/]+)\/credit-applications$/,
	/^v1\/purchase\/imports\/([^/]+)\/credit-applications$/,
	/^v1\/orders\/receipts\/([^/]+)\/refunds$/,
	/^v1\/orders\/orders\/([^/]+)\/payments$/,
	/^v1\/orders\/advance-refunds\/([^/]+)\/reversals$/,
	/^v1\/orders\/orders\/([^/]+)\/cancel$/,
	/^v1\/orders\/orders\/([^/]+)\/cancellations\/retry$/,
	/^v1\/orders\/orders\/([^/]+)\/stock-releases\/retry$/,
	/^v1\/orders\/receipts\/([^/]+)\/cancellations$/,
	/^v1\/orders\/receipts\/([^/]+)\/cancellations\/retry$/,
	/^v1\/orders\/receipts\/([^/]+)\/retry$/,
	/^v1\/orders\/receipts\/([^/]+)\/effect-dismissals$/,
	/^v1\/purchase\/payments\/([^/]+)\/cancellations$/,
	/^v1\/(?:orders|purchase)\/credit-applications\/([^/]+)\/reversals$/
];
const isMoneyWriteShape = (path: string): boolean =>
	MONEY_WRITE_SHAPES.some((shape) => {
		const id = shape.exec(path)?.[1];
		return id !== undefined && isUuid(id);
	});

/** The browser's command id to send to Go for this request, or null when it must not be sent. */
export function forwardedCommandId(method: string, path: string, headers: Headers): string | null {
	const rules = method === 'PUT' && path === 'v1/crm/distribution-rules';
	if (method !== 'POST' && !rules) return null;
	const bulk = BULK_TAILS.some((tail) => path === tail || path.endsWith(`/${tail}`));
	if (
		!rules &&
		!bulk &&
		path !== PURCHASE_ORDERS &&
		!MONEY_WRITES.has(path) &&
		!isMoneyWriteShape(path)
	)
		return null;
	const value = headers.get(COMMAND_ID_HEADER);
	return value !== null && isUuid(value) ? value : null;
}

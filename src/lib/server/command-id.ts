/**
 * The one header the proxy takes from the browser: `X-Command-Id`, the idempotency key of a bulk import chunk, of a
 * money write or of a logged verification call. Go requires it on an import commit and replays its stored 2xx for a
 * repeated id, so a chunk, a payment or a call sent again after a lost answer is not written twice. Go scopes the replay to the verified caller (person, membership,
 * tenant, session, method and path), so a browser-chosen id only ever replays that caller's own answer.
 *
 * Forwarded ONLY on the PUT of the company's distribution rules and on a POST to a path ending `/bulk` or `/bulk/retry`
 * (one held row landed again, which Go keys on its own id), one of the bulk changes on leads or medicines, a
 * purchase order's create, a logged verification call, or a money or stock write Go requires it on
 * (`utils/command-routes.ts`; their answers hold no secret), and only when the value is a UUID. Every other route keeps dropping it: a replayed
 * 2xx elsewhere (a reactivation, an activation) could show a temporary password twice.
 */
import { needsCommandId } from '#lib/utils/command-routes.ts';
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
	'inventory/products/reactivations'
];

/**
 * A purchase order's create, so the reorder screen's retry never makes a second one (its answer is an id and a number).
 */
const PURCHASE_ORDERS = 'v1/purchase/orders';

/** A verification call (not money): a retry after a lost answer must not log it twice. */
const CALLS = /^v1\/platform\/unverified-contacts\/([^/]+)\/calls$/;

/** The browser's command id to send to Go for this request, or null when it must not be sent. */
export function forwardedCommandId(method: string, path: string, headers: Headers): string | null {
	const rules = method === 'PUT' && path === 'v1/crm/distribution-rules';
	if (method !== 'POST' && !rules) return null;
	const bulk = BULK_TAILS.some((tail) => path === tail || path.endsWith(`/${tail}`));
	const call = CALLS.exec(path)?.[1];
	if (
		!rules &&
		!bulk &&
		path !== PURCHASE_ORDERS &&
		!(call !== undefined && isUuid(call)) &&
		!needsCommandId(path)
	)
		return null;
	const value = headers.get(COMMAND_ID_HEADER);
	return value !== null && isUuid(value) ? value : null;
}

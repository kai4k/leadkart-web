/**
 * The one header the proxy takes from the browser: `X-Command-Id`, the idempotency key of one bulk import chunk. Go
 * requires it on a commit and replays its stored 2xx for a repeated id, so a chunk retried after a lost answer is not
 * written twice. Go scopes the replay to the verified caller (person, membership, tenant, session, method and path),
 * so a browser-chosen id only ever replays that caller's own answer.
 *
 * Forwarded ONLY on a POST to a path ending `/bulk` or `/bulk/retry` (one held row landed again, which Go keys on its
 * own id), one of the three bulk changes on leads, or a marketplace purchase (`marketplace/purchases`: its answer holds no secret), and only when the value is a UUID. Every other route keeps
 * dropping it: a replayed 2xx elsewhere (a reactivation, an activation) could show a temporary password twice.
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
	// a marketplace purchase (Go BFF 5aw): a retry after a lost answer replays the stored 201, never a second buy
	'marketplace/purchases'
];

/** The browser's command id to send to Go for this request, or null when it must not be sent. */
export function forwardedCommandId(method: string, path: string, headers: Headers): string | null {
	if (method !== 'POST' || !BULK_TAILS.some((tail) => path === tail || path.endsWith(`/${tail}`)))
		return null;
	const value = headers.get(COMMAND_ID_HEADER);
	return value !== null && isUuid(value) ? value : null;
}
